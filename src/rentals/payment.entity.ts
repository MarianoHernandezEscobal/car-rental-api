import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from '../common/decimal.transformer';
import { User } from '../users/user.entity';
import { Rental } from './rental.entity';

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  TRANSFER = 'TRANSFER',
  OTHER = 'OTHER',
}

export enum PaymentType {
  PAYMENT = 'PAYMENT', // pago del alquiler (seña, saldo...)
  REFUND = 'REFUND', // devolución de dinero del alquiler
  DEPOSIT = 'DEPOSIT', // cobro de la garantía
  DEPOSIT_REFUND = 'DEPOSIT_REFUND', // devolución de la garantía
}

@Entity('payments')
@Index('IDX_payments_paidAt', ['paidAt'])
export class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  rentalId: number;

  @ManyToOne(() => Rental, (r) => r.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rentalId', foreignKeyConstraintName: 'FK_payments_rental' })
  rental: Rental;

  @Column({ type: 'enum', enum: PaymentType, default: PaymentType.PAYMENT })
  type: PaymentType;

  @Column({ type: 'enum', enum: PaymentMethod, default: PaymentMethod.CASH })
  method: PaymentMethod;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  amount: number;

  @Column({ type: 'datetime' })
  paidAt: Date;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reference: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes: string | null;

  @Column({ type: 'int', nullable: true })
  createdById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'createdById', foreignKeyConstraintName: 'FK_payments_createdBy' })
  createdBy: User | null;

  @CreateDateColumn()
  createdAt: Date;
}
