import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export enum DocumentType {
  CI = 'CI',
  PASSPORT = 'PASSPORT',
  DNI = 'DNI',
  OTHER = 'OTHER',
}

@Entity('customers')
@Index('IDX_customers_document', ['documentType', 'documentNumber'], { unique: true })
@Index('IDX_customers_lastName', ['lastName'])
export class Customer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 80 })
  firstName: string;

  @Column({ length: 80 })
  lastName: string;

  @Column({ type: 'enum', enum: DocumentType, default: DocumentType.CI })
  documentType: DocumentType;

  @Column({ length: 30 })
  documentNumber: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  city: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  country: string | null;

  @Column({ type: 'date', nullable: true })
  birthDate: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  licenseNumber: string | null;

  @Column({ type: 'date', nullable: true })
  licenseExpiry: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
