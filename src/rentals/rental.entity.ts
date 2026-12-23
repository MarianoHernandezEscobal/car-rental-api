import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimal } from '../common/decimal.transformer';
import { Customer } from '../customers/customer.entity';
import { User } from '../users/user.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { Payment } from './payment.entity';

export enum RentalStatus {
  RESERVED = 'RESERVED', // reservado, el auto todavía no salió
  ACTIVE = 'ACTIVE', // el cliente tiene el auto
  COMPLETED = 'COMPLETED', // devuelto
  CANCELLED = 'CANCELLED',
}

/** Estados que ocupan el auto en el calendario. */
export const BLOCKING_STATUSES = [RentalStatus.RESERVED, RentalStatus.ACTIVE];

export type ExtraCharge = { description: string; amount: number };

@Entity('rentals')
@Index('IDX_rentals_vehicle_dates', ['vehicleId', 'startAt', 'endAt'])
@Index('IDX_rentals_status', ['status'])
export class Rental {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  customerId: number;

  @ManyToOne(() => Customer, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customerId', foreignKeyConstraintName: 'FK_rentals_customer' })
  customer: Customer;

  @Column()
  vehicleId: number;

  @ManyToOne(() => Vehicle, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'vehicleId', foreignKeyConstraintName: 'FK_rentals_vehicle' })
  vehicle: Vehicle;

  @Column({ type: 'int', nullable: true })
  createdById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'createdById', foreignKeyConstraintName: 'FK_rentals_createdBy' })
  createdBy: User | null;

  @Column({ type: 'datetime' })
  startAt: Date;

  @Column({ type: 'datetime' })
  endAt: Date;

  @Column({ type: 'varchar', length: 120, nullable: true })
  pickupLocation: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  returnLocation: string | null;

  @Column({ type: 'enum', enum: RentalStatus, default: RentalStatus.RESERVED })
  status: RentalStatus;

  @Column({ type: 'char', length: 3 })
  currency: string;

  @Column({ type: 'int' })
  days: number;

  /** Precio por día acordado para este alquiler (por defecto, el del vehículo). */
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  dailyRate: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  baseAmount: number;

  @Column({ type: 'json' })
  extras: ExtraCharge[];

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  extrasAmount: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0, transformer: decimal })
  discount: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  total: number;

  /** Garantía que se pide al cliente (se cobra y devuelve con pagos de tipo DEPOSIT). */
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0, transformer: decimal })
  deposit: number;

  @Column({ type: 'int', nullable: true })
  mileageOut: number | null;

  @Column({ type: 'int', nullable: true })
  mileageIn: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  fuelOut: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  fuelIn: string | null;

  @Column({ type: 'datetime', nullable: true })
  deliveredAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  returnedAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cancelReason: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @OneToMany(() => Payment, (p) => p.rental)
  payments: Payment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
