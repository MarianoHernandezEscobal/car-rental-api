import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository } from 'typeorm';
import { Paginated } from '../common/pagination';
import { BLOCKING_STATUSES, Rental, RentalStatus } from '../rentals/rental.entity';
import { CreateVehicleDto, UpdateVehicleDto, VehicleQuery } from './dto/vehicle.dto';
import { Vehicle, VehicleStatus } from './vehicle.entity';

export type VehicleWithState = Vehicle & { rentedNow: boolean };

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
  ) {}

  async findAll(q: VehicleQuery): Promise<Paginated<VehicleWithState>> {
    const qb = this.vehicles.createQueryBuilder('v').orderBy('v.brand', 'ASC').addOrderBy('v.model', 'ASC');
    if (q.status) qb.andWhere('v.status = :status', { status: q.status });
    if (q.category) qb.andWhere('v.category = :category', { category: q.category });
    if (q.search?.trim()) {
      const s = `%${q.search.trim()}%`;
      qb.andWhere(
        new Brackets((w) =>
          w.where('v.plate LIKE :s', { s }).orWhere("CONCAT(v.brand, ' ', v.model) LIKE :s", { s }),
        ),
      );
    }
    const [items, total] = await qb.skip((q.page - 1) * q.limit).take(q.limit).getManyAndCount();

    // Marca cuáles tienen el auto afuera ahora (alquiler en curso).
    const active = items.length
      ? await this.rentals.find({
          select: { vehicleId: true },
          where: { vehicleId: In(items.map((v) => v.id)), status: RentalStatus.ACTIVE },
        })
      : [];
    const rented = new Set(active.map((r) => r.vehicleId));
    return { items: items.map((v) => ({ ...v, rentedNow: rented.has(v.id) })), total, page: q.page, limit: q.limit };
  }

  async findOne(id: number) {
    const vehicle = await this.vehicles.findOneBy({ id });
    if (!vehicle) throw new NotFoundException('Vehículo no encontrado');
    return vehicle;
  }

  /** Vehículos habilitados sin alquileres que se superpongan con [startAt, endAt). */
  async findAvailable(startAt: Date, endAt: Date, excludeRentalId?: number) {
    const busy = this.rentals
      .createQueryBuilder('r')
      .select('r.vehicleId')
      .where('r.status IN (:...blocking)')
      .andWhere('r.startAt < :endAt AND r.endAt > :startAt');
    if (excludeRentalId) busy.andWhere('r.id != :excludeRentalId');

    return this.vehicles
      .createQueryBuilder('v')
      .where('v.status = :available', { available: VehicleStatus.AVAILABLE })
      .andWhere(`v.id NOT IN (${busy.getQuery()})`)
      .setParameters({ blocking: BLOCKING_STATUSES, startAt, endAt, excludeRentalId })
      .orderBy('v.category', 'ASC')
      .addOrderBy('v.dailyRate', 'ASC')
      .getMany();
  }

  async create(dto: CreateVehicleDto) {
    const plate = normalizePlate(dto.plate);
    await this.assertPlateFree(plate);
    const saved = await this.vehicles.save(this.vehicles.create({ ...dto, plate }));
    return this.findOne(saved.id);
  }

  async update(id: number, dto: UpdateVehicleDto) {
    const vehicle = await this.findOne(id);
    const plate = dto.plate ? normalizePlate(dto.plate) : vehicle.plate;
    await this.assertPlateFree(plate, id);
    Object.assign(vehicle, dto, { plate });
    await this.vehicles.save(vehicle);
    return this.findOne(id);
  }

  async remove(id: number) {
    await this.findOne(id);
    if (await this.rentals.existsBy({ vehicleId: id })) {
      throw new ConflictException('El vehículo tiene alquileres registrados: dalo de baja (estado "Inactivo") en lugar de borrarlo');
    }
    await this.vehicles.delete(id);
  }

  private async assertPlateFree(plate: string, exceptId?: number) {
    const other = await this.vehicles.findOneBy({ plate });
    if (other && other.id !== exceptId) throw new ConflictException('Ya existe un vehículo con esa matrícula');
  }
}

function normalizePlate(plate: string) {
  return plate.replace(/[\s\-]/g, '').toUpperCase();
}
