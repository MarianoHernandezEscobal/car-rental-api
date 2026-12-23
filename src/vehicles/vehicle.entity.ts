import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { decimal } from '../common/decimal.transformer';

export enum VehicleCategory {
  ECONOMY = 'ECONOMY',
  COMPACT = 'COMPACT',
  SEDAN = 'SEDAN',
  SUV = 'SUV',
  PICKUP = 'PICKUP',
  VAN = 'VAN',
}

export enum Transmission {
  MANUAL = 'MANUAL',
  AUTOMATIC = 'AUTOMATIC',
}

export enum FuelType {
  GASOLINE = 'GASOLINE',
  DIESEL = 'DIESEL',
  HYBRID = 'HYBRID',
  ELECTRIC = 'ELECTRIC',
}

// "Alquilado" no es un estado guardado: sale de los alquileres en curso.
export enum VehicleStatus {
  AVAILABLE = 'AVAILABLE',
  MAINTENANCE = 'MAINTENANCE',
  INACTIVE = 'INACTIVE',
}

@Entity('vehicles')
@Index('IDX_vehicles_plate', ['plate'], { unique: true })
export class Vehicle {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 60 })
  brand: string;

  @Column({ length: 60 })
  model: string;

  @Column({ type: 'smallint' })
  year: number;

  @Column({ length: 20 })
  plate: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  color: string | null;

  @Column({ type: 'enum', enum: VehicleCategory, default: VehicleCategory.ECONOMY })
  category: VehicleCategory;

  @Column({ type: 'enum', enum: Transmission, default: Transmission.MANUAL })
  transmission: Transmission;

  @Column({ type: 'enum', enum: FuelType, default: FuelType.GASOLINE })
  fuel: FuelType;

  @Column({ type: 'tinyint', default: 5 })
  seats: number;

  @Column({ type: 'int', default: 0 })
  mileage: number;

  /** Precio base por día (temporada normal). */
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal })
  dailyRate: number;

  @Column({ type: 'enum', enum: VehicleStatus, default: VehicleStatus.AVAILABLE })
  status: VehicleStatus;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
