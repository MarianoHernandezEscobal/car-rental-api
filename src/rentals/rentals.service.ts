import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { AuthUser } from '../common/auth.decorators';
import { addDays, localDay, startOfLocalDay } from '../common/dates';
import { round2 } from '../common/decimal.transformer';
import { Paginated } from '../common/pagination';
import { Customer } from '../customers/customer.entity';
import { Invoice, InvoiceStatus } from '../invoices/invoice.entity';
import { Vehicle, VehicleStatus } from '../vehicles/vehicle.entity';
import {
  CalendarQuery,
  CancelRentalDto,
  CreateRentalDto,
  DeliverRentalDto,
  QuoteDto,
  RentalQuery,
  ReturnRentalDto,
  UpdateRentalDto,
} from './dto/rental.dto';
import { Payment, PaymentType } from './payment.entity';
import { PricingService } from './pricing.service';
import { BLOCKING_STATUSES, Rental, RentalStatus } from './rental.entity';

export type RentalBalance = {
  paid: number; // pagos - devoluciones
  balance: number; // lo que falta cobrar del alquiler
  depositHeld: number; // garantía cobrada y todavía no devuelta
};

@Injectable()
export class RentalsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(Invoice) private readonly invoices: Repository<Invoice>,
    private readonly pricing: PricingService,
    private readonly config: ConfigService,
  ) {}

  // ---------- consultas ----------

  async quote(dto: QuoteDto) {
    const vehicle = await this.vehicles.findOneBy({ id: dto.vehicleId });
    if (!vehicle) throw new NotFoundException('Vehículo no encontrado');
    const quote = this.pricing.quote(vehicle, new Date(dto.startAt), new Date(dto.endAt), {
      dailyRate: dto.dailyRate,
      extras: dto.extras,
      discount: dto.discount,
    });
    return { ...quote, currency: this.currency };
  }

  async findAll(q: RentalQuery): Promise<Paginated<Rental>> {
    const qb = this.rentals
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.customer', 'c')
      .leftJoinAndSelect('r.vehicle', 'v')
      .orderBy('r.startAt', 'DESC');
    if (q.status) qb.andWhere('r.status = :status', { status: q.status });
    if (q.vehicleId) qb.andWhere('r.vehicleId = :vehicleId', { vehicleId: q.vehicleId });
    if (q.customerId) qb.andWhere('r.customerId = :customerId', { customerId: q.customerId });
    if (q.from) qb.andWhere('r.endAt > :from', { from: startOfLocalDay(q.from) });
    if (q.to) qb.andWhere('r.startAt < :to', { to: startOfLocalDay(addDays(q.to, 1)) });
    if (q.search?.trim()) {
      const s = `%${q.search.trim()}%`;
      qb.andWhere(
        new Brackets((w) =>
          w
            .where("CONCAT(c.firstName, ' ', c.lastName) LIKE :s", { s })
            .orWhere('c.documentNumber LIKE :s', { s })
            .orWhere('v.plate LIKE :s', { s })
            .orWhere("CONCAT(v.brand, ' ', v.model) LIKE :s", { s })
            .orWhere('CAST(r.id AS CHAR) = :id', { id: q.search!.trim().replace(/^A-?0*/i, '') }),
        ),
      );
    }
    const [items, total] = await qb.skip((q.page - 1) * q.limit).take(q.limit).getManyAndCount();
    return { items, total, page: q.page, limit: q.limit };
  }

  /** Detalle completo: cliente, vehículo, pagos, facturas y saldo. */
  async findOne(id: number) {
    const rental = await this.rentals.findOne({
      where: { id },
      relations: { customer: true, vehicle: true, createdBy: true, payments: { createdBy: true } },
      order: { payments: { paidAt: 'ASC' } },
    });
    if (!rental) throw new NotFoundException('Alquiler no encontrado');
    const invoices = await this.invoices.find({ where: { rentalId: id }, order: { number: 'DESC' } });
    return { ...rental, invoices, ...this.balance(rental, rental.payments) };
  }

  balance(rental: Pick<Rental, 'total'>, payments: Payment[]): RentalBalance {
    const sum = (type: PaymentType) => payments.filter((p) => p.type === type).reduce((s, p) => s + p.amount, 0);
    const paid = round2(sum(PaymentType.PAYMENT) - sum(PaymentType.REFUND));
    return {
      paid,
      balance: round2(rental.total - paid),
      depositHeld: round2(sum(PaymentType.DEPOSIT) - sum(PaymentType.DEPOSIT_REFUND)),
    };
  }

  /** Guía de fechas: vehículos y alquileres (no cancelados) entre dos días, inclusive. */
  async calendar(q: CalendarQuery) {
    if (q.to < q.from) throw new BadRequestException('Rango de fechas inválido');
    const from = startOfLocalDay(q.from);
    const to = startOfLocalDay(addDays(q.to, 1));
    const rentals = await this.rentals
      .createQueryBuilder('r')
      .leftJoin('r.customer', 'c')
      .addSelect(['c.id', 'c.firstName', 'c.lastName', 'c.phone'])
      .where('r.status != :cancelled', { cancelled: RentalStatus.CANCELLED })
      .andWhere('r.startAt < :to AND r.endAt > :from', { from, to })
      .orderBy('r.startAt', 'ASC')
      .getMany();

    // Vehículos activos, más los inactivos que igual tengan alquileres en el rango.
    const withRentals = [...new Set(rentals.map((r) => r.vehicleId))];
    const vehicles = await this.vehicles.find({
      where: withRentals.length
        ? [{ status: Not(VehicleStatus.INACTIVE) }, { id: In(withRentals) }]
        : { status: Not(VehicleStatus.INACTIVE) },
      order: { category: 'ASC', brand: 'ASC', model: 'ASC' },
    });
    return { from: q.from, to: q.to, vehicles, rentals };
  }

  // ---------- altas y cambios ----------

  async create(dto: CreateRentalDto, user: AuthUser) {
    const id = await this.dataSource.transaction(async (em) => {
      const startAt = new Date(dto.startAt);
      const endAt = new Date(dto.endAt);
      const vehicle = await this.lockAvailableVehicle(em, dto.vehicleId);
      const customer = await em.findOneBy(Customer, { id: dto.customerId });
      if (!customer) throw new NotFoundException('Cliente no encontrado');
      assertLicense(customer, endAt);
      await this.assertNoOverlap(em, vehicle.id, startAt, endAt);

      const quote = this.pricing.quote(vehicle, startAt, endAt, {
        dailyRate: dto.dailyRate,
        extras: dto.extras,
        discount: dto.discount,
      });
      const rental = em.create(Rental, {
        customerId: customer.id,
        vehicleId: vehicle.id,
        createdById: user.id,
        startAt,
        endAt,
        pickupLocation: dto.pickupLocation ?? null,
        returnLocation: dto.returnLocation ?? null,
        deposit: round2(dto.deposit ?? 0),
        notes: dto.notes ?? null,
        currency: this.currency,
        status: RentalStatus.RESERVED,
        ...quote,
      });
      return (await em.save(rental)).id;
    });
    return this.findOne(id);
  }

  /**
   * Con el alquiler reservado se puede cambiar todo (y se recalcula el precio).
   * Una vez que el auto salió solo se pueden cambiar notas, lugares y garantía.
   */
  async update(id: number, dto: UpdateRentalDto) {
    await this.dataSource.transaction(async (em) => {
      const rental = await em.findOne(Rental, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!rental) throw new NotFoundException('Alquiler no encontrado');

      if (dto.pickupLocation !== undefined) rental.pickupLocation = dto.pickupLocation;
      if (dto.returnLocation !== undefined) rental.returnLocation = dto.returnLocation;
      if (dto.notes !== undefined) rental.notes = dto.notes;
      if (dto.deposit !== undefined) rental.deposit = round2(dto.deposit);

      const pricingChange = ['vehicleId', 'customerId', 'startAt', 'endAt', 'dailyRate', 'extras', 'discount'].some(
        (k) => dto[k as keyof UpdateRentalDto] !== undefined,
      );
      if (pricingChange) {
        if (rental.status !== RentalStatus.RESERVED) {
          throw new BadRequestException('Solo se pueden cambiar fechas, vehículo o precio mientras el alquiler está reservado');
        }
        await this.assertNoIssuedInvoice(em, id);
        const startAt = dto.startAt ? new Date(dto.startAt) : rental.startAt;
        const endAt = dto.endAt ? new Date(dto.endAt) : rental.endAt;
        const vehicle = await this.lockAvailableVehicle(em, dto.vehicleId ?? rental.vehicleId);
        const customer = await em.findOneBy(Customer, { id: dto.customerId ?? rental.customerId });
        if (!customer) throw new NotFoundException('Cliente no encontrado');
        assertLicense(customer, endAt);
        await this.assertNoOverlap(em, vehicle.id, startAt, endAt, id);

        // Si cambia el auto y no se indica precio, toma el precio del auto nuevo.
        const vehicleChanged = vehicle.id !== rental.vehicleId;
        const quote = this.pricing.quote(vehicle, startAt, endAt, {
          dailyRate: dto.dailyRate ?? (vehicleChanged ? vehicle.dailyRate : rental.dailyRate),
          extras: dto.extras ?? rental.extras,
          discount: dto.discount ?? rental.discount,
        });
        Object.assign(rental, { vehicleId: vehicle.id, customerId: customer.id, startAt, endAt, ...quote });
      }
      await em.save(rental);
    });
    return this.findOne(id);
  }

  /** Entrega del auto al cliente: RESERVED -> ACTIVE. */
  async deliver(id: number, dto: DeliverRentalDto) {
    await this.dataSource.transaction(async (em) => {
      const rental = await this.lockRental(em, id, RentalStatus.RESERVED, 'Solo se puede entregar un alquiler reservado');
      const vehicle = await this.lockAvailableVehicle(em, rental.vehicleId);
      const busy = await em.existsBy(Rental, { vehicleId: vehicle.id, status: RentalStatus.ACTIVE, id: Not(id) });
      if (busy) throw new ConflictException('Ese vehículo todavía figura en otro alquiler en curso: registrá primero esa devolución');

      rental.status = RentalStatus.ACTIVE;
      rental.deliveredAt = new Date();
      rental.mileageOut = dto.mileageOut ?? vehicle.mileage;
      rental.fuelOut = dto.fuelOut ?? null;
      await em.save(rental);
      if (rental.mileageOut > vehicle.mileage) await em.update(Vehicle, vehicle.id, { mileage: rental.mileageOut });
    });
    return this.findOne(id);
  }

  /** Devolución del auto: ACTIVE -> COMPLETED, con cargos extra opcionales. */
  async returnVehicle(id: number, dto: ReturnRentalDto) {
    await this.dataSource.transaction(async (em) => {
      const rental = await this.lockRental(em, id, RentalStatus.ACTIVE, 'Solo se puede registrar la devolución de un alquiler en curso');
      if (rental.mileageOut !== null && dto.mileageIn < rental.mileageOut) {
        throw new BadRequestException(`El kilometraje de llegada no puede ser menor al de salida (${rental.mileageOut} km)`);
      }
      if (dto.extraCharges?.length) {
        await this.assertNoIssuedInvoice(em, id);
        const extras = [
          ...rental.extras,
          ...dto.extraCharges.map((e) => ({ description: e.description.trim(), amount: round2(e.amount) })),
        ];
        rental.extras = extras;
        rental.extrasAmount = round2(extras.reduce((s, e) => s + e.amount, 0));
        rental.total = round2(rental.baseAmount + rental.extrasAmount - rental.discount);
      }
      rental.status = RentalStatus.COMPLETED;
      rental.returnedAt = new Date();
      rental.mileageIn = dto.mileageIn;
      rental.fuelIn = dto.fuelIn ?? null;
      await em.save(rental);
      await em.update(Vehicle, rental.vehicleId, { mileage: dto.mileageIn });
    });
    return this.findOne(id);
  }

  async cancel(id: number, dto: CancelRentalDto) {
    await this.dataSource.transaction(async (em) => {
      const rental = await this.lockRental(
        em,
        id,
        RentalStatus.RESERVED,
        'Solo se puede cancelar un alquiler reservado (si el auto ya salió, registrá la devolución)',
      );
      await this.assertNoIssuedInvoice(em, id);
      rental.status = RentalStatus.CANCELLED;
      rental.cancelledAt = new Date();
      rental.cancelReason = dto.reason?.trim() || null;
      await em.save(rental);
    });
    return this.findOne(id);
  }

  // ---------- panel de inicio ----------

  async dashboard() {
    const now = new Date();
    const today = localDay(now);
    const tomorrow = startOfLocalDay(addDays(today, 1));
    const inAWeek = startOfLocalDay(addDays(today, 8));
    const monthStart = startOfLocalDay(`${today.slice(0, 8)}01`);

    const base = () =>
      this.rentals
        .createQueryBuilder('r')
        .leftJoin('r.customer', 'c')
        .addSelect(['c.id', 'c.firstName', 'c.lastName', 'c.phone'])
        .leftJoin('r.vehicle', 'v')
        .addSelect(['v.id', 'v.brand', 'v.model', 'v.plate']);

    const [pickups, returns, upcoming, activeCount, vehicleCount, maintenanceCount] = await Promise.all([
      // Salidas de hoy (y reservas atrasadas que todavía no se entregaron)
      base().where('r.status = :s', { s: RentalStatus.RESERVED }).andWhere('r.startAt < :tomorrow', { tomorrow }).orderBy('r.startAt').getMany(),
      // Devoluciones de hoy (y atrasadas)
      base().where('r.status = :s', { s: RentalStatus.ACTIVE }).andWhere('r.endAt < :tomorrow', { tomorrow }).orderBy('r.endAt').getMany(),
      // Próximos 7 días
      base()
        .where('r.status = :s', { s: RentalStatus.RESERVED })
        .andWhere('r.startAt >= :tomorrow AND r.startAt < :inAWeek', { tomorrow, inAWeek })
        .orderBy('r.startAt')
        .getMany(),
      this.rentals.countBy({ status: RentalStatus.ACTIVE }),
      this.vehicles.countBy({ status: Not(VehicleStatus.INACTIVE) }),
      this.vehicles.countBy({ status: VehicleStatus.MAINTENANCE }),
    ]);

    const income = await this.payments
      .createQueryBuilder('p')
      .select(`COALESCE(SUM(CASE WHEN p.type = :pay THEN p.amount WHEN p.type = :refund THEN -p.amount ELSE 0 END), 0)`, 'total')
      .where('p.paidAt >= :monthStart', { monthStart, pay: PaymentType.PAYMENT, refund: PaymentType.REFUND })
      .getRawOne<{ total: string }>();
    const invoiced = await this.invoices
      .createQueryBuilder('i')
      .select('COALESCE(SUM(i.total), 0)', 'total')
      .where('i.status = :issued AND i.issuedAt >= :monthStart', { issued: InvoiceStatus.ISSUED, monthStart })
      .getRawOne<{ total: string }>();

    return {
      today,
      currency: this.currency,
      pickups: pickups.map((r) => ({ ...r, overdue: r.startAt < startOfLocalDay(today) })),
      returns: returns.map((r) => ({ ...r, overdue: r.endAt < now })),
      upcoming,
      stats: {
        vehicles: vehicleCount,
        rentedNow: activeCount,
        maintenance: maintenanceCount,
        availableNow: Math.max(0, vehicleCount - activeCount - maintenanceCount),
        incomeThisMonth: round2(Number(income?.total ?? 0)),
        invoicedThisMonth: round2(Number(invoiced?.total ?? 0)),
      },
    };
  }

  // ---------- helpers ----------

  private get currency() {
    return this.config.get<string>('CURRENCY') ?? 'USD';
  }

  private async lockRental(em: EntityManager, id: number, expected: RentalStatus, message: string) {
    const rental = await em.findOne(Rental, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!rental) throw new NotFoundException('Alquiler no encontrado');
    if (rental.status !== expected) throw new BadRequestException(message);
    return rental;
  }

  /** Bloquea la fila del vehículo: dos reservas simultáneas del mismo auto se hacen de a una. */
  private async lockAvailableVehicle(em: EntityManager, vehicleId: number) {
    const vehicle = await em.findOne(Vehicle, { where: { id: vehicleId }, lock: { mode: 'pessimistic_write' } });
    if (!vehicle) throw new NotFoundException('Vehículo no encontrado');
    if (vehicle.status !== VehicleStatus.AVAILABLE) {
      throw new BadRequestException(`El vehículo ${vehicle.plate} no está disponible (${vehicle.status === VehicleStatus.MAINTENANCE ? 'en mantenimiento' : 'inactivo'})`);
    }
    return vehicle;
  }

  private async assertNoOverlap(em: EntityManager, vehicleId: number, startAt: Date, endAt: Date, exceptId?: number) {
    if (endAt <= startAt) throw new BadRequestException('La devolución tiene que ser posterior al retiro');
    const qb = em
      .createQueryBuilder(Rental, 'r')
      .leftJoinAndSelect('r.customer', 'c')
      .where('r.vehicleId = :vehicleId', { vehicleId })
      .andWhere('r.status IN (:...blocking)', { blocking: BLOCKING_STATUSES })
      .andWhere('r.startAt < :endAt AND r.endAt > :startAt', { startAt, endAt });
    if (exceptId) qb.andWhere('r.id != :exceptId', { exceptId });
    const clash = await qb.getOne();
    if (clash) {
      throw new ConflictException(
        `El vehículo ya está reservado en esas fechas (alquiler A-${String(clash.id).padStart(5, '0')}, ` +
          `${clash.customer.firstName} ${clash.customer.lastName}, del ${localDay(clash.startAt)} al ${localDay(clash.endAt)})`,
      );
    }
  }

  private async assertNoIssuedInvoice(em: EntityManager, rentalId: number) {
    if (await em.existsBy(Invoice, { rentalId, status: InvoiceStatus.ISSUED })) {
      throw new BadRequestException('El alquiler ya tiene una factura emitida: anulala antes de cambiar importes');
    }
  }
}

function assertLicense(customer: Customer, endAt: Date) {
  if (customer.licenseExpiry && customer.licenseExpiry < localDay(endAt)) {
    throw new BadRequestException(
      `La licencia de conducir de ${customer.firstName} ${customer.lastName} vence el ${customer.licenseExpiry}, antes de la devolución`,
    );
  }
}
