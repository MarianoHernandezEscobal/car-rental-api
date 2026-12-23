import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from '../common/decimal.transformer';
import { Rental } from '../rentals/rental.entity';
import { User } from '../users/user.entity';

export enum InvoiceStatus {
  ISSUED = 'ISSUED',
  VOID = 'VOID',
}

export type InvoiceLine = { description: string; quantity: number; unitPrice: number; amount: number };

/**
 * Factura interna. Guarda una copia de los datos del cliente y de las líneas:
 * si después se edita el cliente o el alquiler, la factura emitida no cambia.
 * (No es un comprobante fiscal electrónico de DGI.)
 */
@Entity('invoices')
@Index('IDX_invoices_number', ['number'], { unique: true })
@Index('IDX_invoices_issuedAt', ['issuedAt'])
export class Invoice {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  number: number;

  @Column()
  rentalId: number;

  @ManyToOne(() => Rental, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'rentalId', foreignKeyConstraintName: 'FK_invoices_rental' })
  rental: Rental;

  @Column({ length: 170 })
  customerName: string;

  @Column({ length: 50 })
  customerDocument: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  customerAddress: string | null;

  @Column({ type: 'datetime' })
  issuedAt: Date;

  @Column({ type: 'char', length: 3 })
  currency: string;

  @Column({ type: 'json' })
  lines: InvoiceLine[];

  /** Importe sin impuestos. */
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  subtotal: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, transformer: decimal })
  taxRate: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  taxAmount: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  total: number;

  @Column({ type: 'enum', enum: InvoiceStatus, default: InvoiceStatus.ISSUED })
  status: InvoiceStatus;

  @Column({ type: 'datetime', nullable: true })
  voidedAt: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  voidReason: string | null;

  @Column({ type: 'int', nullable: true })
  createdById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'createdById', foreignKeyConstraintName: 'FK_invoices_createdBy' })
  createdBy: User | null;

  @CreateDateColumn()
  createdAt: Date;
}
