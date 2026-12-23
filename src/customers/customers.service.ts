import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { Paginated, PageQuery } from '../common/pagination';
import { Rental } from '../rentals/rental.entity';
import { CustomerDocumentsService } from './customer-documents.service';
import { Customer, DocumentType } from './customer.entity';
import { CreateCustomerDto, UpdateCustomerDto } from './dto/customer.dto';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    private readonly documents: CustomerDocumentsService,
  ) {}

  async findAll(q: PageQuery): Promise<Paginated<Customer>> {
    const qb = this.customers.createQueryBuilder('c').orderBy('c.lastName', 'ASC').addOrderBy('c.firstName', 'ASC');
    if (q.search?.trim()) {
      const s = `%${q.search.trim()}%`;
      qb.where(
        new Brackets((w) =>
          w
            .where("CONCAT(c.firstName, ' ', c.lastName) LIKE :s", { s })
            .orWhere("CONCAT(c.lastName, ' ', c.firstName) LIKE :s", { s })
            .orWhere('c.documentNumber LIKE :s', { s })
            .orWhere('c.email LIKE :s', { s })
            .orWhere('c.phone LIKE :s', { s }),
        ),
      );
    }
    const [items, total] = await qb
      .skip((q.page - 1) * q.limit)
      .take(q.limit)
      .getManyAndCount();
    return { items, total, page: q.page, limit: q.limit };
  }

  async findOne(id: number) {
    const customer = await this.customers.findOneBy({ id });
    if (!customer) throw new NotFoundException('Cliente no encontrado');
    return customer;
  }

  /** Cliente con su historial de alquileres y sus documentos (cédula, libreta...). */
  async findOneWithRentals(id: number) {
    const customer = await this.findOne(id);
    const [rentals, documents] = await Promise.all([
      this.rentals.find({ where: { customerId: id }, relations: { vehicle: true }, order: { startAt: 'DESC' } }),
      this.documents.list(id),
    ]);
    return { ...customer, rentals, documents };
  }

  async create(dto: CreateCustomerDto) {
    const documentType = dto.documentType ?? DocumentType.CI;
    const documentNumber = normalizeDoc(dto.documentNumber);
    await this.assertDocumentFree(documentType, documentNumber);
    const saved = await this.customers.save(
      this.customers.create({ ...dto, documentType, documentNumber, firstName: dto.firstName.trim(), lastName: dto.lastName.trim() }),
    );
    return this.findOne(saved.id);
  }

  async update(id: number, dto: UpdateCustomerDto) {
    const customer = await this.findOne(id);
    const documentType = dto.documentType ?? customer.documentType;
    const documentNumber = dto.documentNumber ? normalizeDoc(dto.documentNumber) : customer.documentNumber;
    await this.assertDocumentFree(documentType, documentNumber, id);
    Object.assign(customer, dto, { documentType, documentNumber });
    await this.customers.save(customer);
    return this.findOne(id);
  }

  async remove(id: number) {
    await this.findOne(id);
    if (await this.rentals.existsBy({ customerId: id })) {
      throw new ConflictException('El cliente tiene alquileres registrados: no se puede borrar');
    }
    await this.customers.delete(id);
    await this.documents.removeAllFiles(id);
  }

  private async assertDocumentFree(documentType: DocumentType, documentNumber: string, exceptId?: number) {
    const other = await this.customers.findOneBy({ documentType, documentNumber });
    if (other && other.id !== exceptId) {
      throw new ConflictException(`Ya existe un cliente con ese documento: ${other.firstName} ${other.lastName}`);
    }
  }
}

/** "1.234.567-8" y "12345678" son el mismo documento. */
function normalizeDoc(doc: string) {
  return doc.replace(/[\s.\-]/g, '').toUpperCase();
}
