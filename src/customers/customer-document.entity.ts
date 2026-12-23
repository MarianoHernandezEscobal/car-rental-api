import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';
import { Customer } from './customer.entity';

export enum CustomerDocumentKind {
  ID_FRONT = 'ID_FRONT', // cédula, frente
  ID_BACK = 'ID_BACK', // cédula, dorso
  LICENSE_FRONT = 'LICENSE_FRONT', // libreta de conducir, frente
  LICENSE_BACK = 'LICENSE_BACK', // libreta de conducir, dorso
  OTHER = 'OTHER', // pasaporte, comprobante de domicilio, etc. (puede haber varios)
}

/**
 * Foto o PDF de un documento del cliente. El archivo vive en disco (UPLOADS_DIR, un volumen
 * de Docker que NO se publica): solo se descarga a través de la API, con sesión iniciada.
 */
@Entity('customer_documents')
@Index('IDX_customer_documents_customer', ['customerId', 'kind'])
export class CustomerDocument {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  customerId: number;

  @ManyToOne(() => Customer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customerId', foreignKeyConstraintName: 'FK_customer_documents_customer' })
  customer: Customer;

  @Column({ type: 'enum', enum: CustomerDocumentKind })
  kind: CustomerDocumentKind;

  /** Ruta relativa dentro de UPLOADS_DIR (nombre aleatorio, nunca el original). */
  @Column({ length: 255, select: false })
  storagePath: string;

  @Column({ length: 255 })
  originalName: string;

  @Column({ length: 100 })
  mimeType: string;

  @Column({ type: 'int' })
  size: number;

  @Column({ type: 'int', nullable: true })
  uploadedById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'uploadedById', foreignKeyConstraintName: 'FK_customer_documents_uploadedBy' })
  uploadedBy: User | null;

  @CreateDateColumn()
  createdAt: Date;
}
