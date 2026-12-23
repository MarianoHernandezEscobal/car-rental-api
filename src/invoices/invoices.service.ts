import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';
import { AuthUser } from '../common/auth.decorators';
import { addDays, localDay, startOfLocalDay } from '../common/dates';
import { round2 } from '../common/decimal.transformer';
import { Rental, RentalStatus } from '../rentals/rental.entity';
import { InvoiceQuery, VoidInvoiceDto } from './dto/invoice.dto';
import { Invoice, InvoiceLine, InvoiceStatus } from './invoice.entity';

const DOC_LABEL: Record<string, string> = { CI: 'CI', PASSPORT: 'Pasaporte', DNI: 'DNI', OTHER: 'Doc.' };

@Injectable()
export class InvoicesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Invoice) private readonly invoices: Repository<Invoice>,
    private readonly config: ConfigService,
  ) {}

  /** Listado con totales del período (solo facturas emitidas, sin anuladas). */
  async findAll(q: InvoiceQuery) {
    const qb = this.invoices.createQueryBuilder('i').orderBy('i.number', 'DESC');
    if (q.status) qb.andWhere('i.status = :status', { status: q.status });
    if (q.from) qb.andWhere('i.issuedAt >= :from', { from: startOfLocalDay(q.from) });
    if (q.to) qb.andWhere('i.issuedAt < :to', { to: startOfLocalDay(addDays(q.to, 1)) });
    if (q.search?.trim()) {
      const s = `%${q.search.trim()}%`;
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('i.customerName LIKE :s', { s })
            .orWhere('i.customerDocument LIKE :s', { s })
            .orWhere('CAST(i.number AS CHAR) = :n', { n: q.search!.trim().replace(/^0+/, '') }),
        ),
      );
    }

    const totals = await qb
      .clone()
      .orderBy()
      .select('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(i.subtotal), 0)', 'subtotal')
      .addSelect('COALESCE(SUM(i.taxAmount), 0)', 'tax')
      .addSelect('COALESCE(SUM(i.total), 0)', 'total')
      .andWhere('i.status = :issued', { issued: InvoiceStatus.ISSUED })
      .getRawOne<{ count: string; subtotal: string; tax: string; total: string }>();

    const [items, total] = await qb.skip((q.page - 1) * q.limit).take(q.limit).getManyAndCount();
    return {
      items,
      total,
      page: q.page,
      limit: q.limit,
      summary: {
        issuedCount: Number(totals?.count ?? 0),
        subtotal: round2(Number(totals?.subtotal ?? 0)),
        tax: round2(Number(totals?.tax ?? 0)),
        total: round2(Number(totals?.total ?? 0)),
      },
    };
  }

  async findOne(id: number) {
    const invoice = await this.invoices.findOne({
      where: { id },
      relations: { rental: { vehicle: true }, createdBy: true },
    });
    if (!invoice) throw new NotFoundException('Factura no encontrada');
    return invoice;
  }

  /** Emite la factura de un alquiler (una sola vigente por alquiler). */
  async createForRental(rentalId: number, user: AuthUser) {
    const id = await this.dataSource.transaction(async (em) => {
      const rental = await em.findOne(Rental, {
        where: { id: rentalId },
        relations: { customer: true, vehicle: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!rental) throw new NotFoundException('Alquiler no encontrado');
      if (rental.status === RentalStatus.CANCELLED) throw new BadRequestException('No se puede facturar un alquiler cancelado');
      if (rental.total <= 0) throw new BadRequestException('El alquiler no tiene importe para facturar');
      if (await em.existsBy(Invoice, { rentalId, status: InvoiceStatus.ISSUED })) {
        throw new BadRequestException('Este alquiler ya tiene una factura emitida');
      }

      // Numeración correlativa. El índice único sobre "number" impide duplicados aunque haya carreras.
      const last = await em
        .createQueryBuilder(Invoice, 'i')
        .select('MAX(i.number)', 'max')
        .setLock('pessimistic_write')
        .getRawOne<{ max: number | null }>();

      const taxRate = Number(this.config.get('TAX_RATE') ?? 22);
      const includeTax = this.config.get<boolean>('PRICES_INCLUDE_TAX') ?? true;
      const lines = buildLines(rental);
      const linesTotal = round2(lines.reduce((s, l) => s + l.amount, 0));
      const subtotal = includeTax ? round2(linesTotal / (1 + taxRate / 100)) : linesTotal;
      const total = includeTax ? linesTotal : round2(linesTotal * (1 + taxRate / 100));
      const c = rental.customer;

      const invoice = em.create(Invoice, {
        number: Number(last?.max ?? 0) + 1,
        rentalId,
        customerName: `${c.firstName} ${c.lastName}`,
        customerDocument: `${DOC_LABEL[c.documentType] ?? ''} ${c.documentNumber}`.trim(),
        customerAddress: [c.address, c.city, c.country].filter(Boolean).join(', ') || null,
        issuedAt: new Date(),
        currency: rental.currency,
        lines,
        subtotal,
        taxRate,
        taxAmount: round2(total - subtotal),
        total,
        status: InvoiceStatus.ISSUED,
        createdById: user.id,
      });
      return (await em.save(invoice)).id;
    });
    return this.findOne(id);
  }

  async void(id: number, dto: VoidInvoiceDto) {
    const invoice = await this.findOne(id);
    if (invoice.status === InvoiceStatus.VOID) throw new BadRequestException('La factura ya está anulada');
    await this.invoices.update(id, { status: InvoiceStatus.VOID, voidedAt: new Date(), voidReason: dto.reason.trim() });
    return this.findOne(id);
  }
}

function buildLines(rental: Rental): InvoiceLine[] {
  const v = rental.vehicle;
  const period = `del ${fmt(localDay(rental.startAt))} al ${fmt(localDay(rental.endAt))}`;
  const lines: InvoiceLine[] = [
    {
      description: `Alquiler ${v.brand} ${v.model} (${v.plate}) ${period} - ${rental.days} día${rental.days === 1 ? '' : 's'}`,
      quantity: rental.days,
      unitPrice: rental.dailyRate,
      amount: rental.baseAmount,
    },
  ];
  for (const e of rental.extras) {
    lines.push({ description: e.description, quantity: 1, unitPrice: e.amount, amount: e.amount });
  }
  if (rental.discount > 0) {
    lines.push({ description: 'Descuento', quantity: 1, unitPrice: -rental.discount, amount: -rental.discount });
  }
  return lines;
}

const fmt = (day: string) => day.split('-').reverse().join('/');
