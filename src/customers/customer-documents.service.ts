import { BadRequestException, Injectable, Logger, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import { mkdir, rm, unlink, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { Repository } from 'typeorm';
import { AuthUser } from '../common/auth.decorators';
import { CustomerDocument, CustomerDocumentKind } from './customer-document.entity';
import { Customer } from './customer.entity';

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

// Tipos aceptados, verificados por el contenido real del archivo (no por la extensión).
const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/webp', ext: 'webp', test: (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
  // Fotos de iPhone
  { mime: 'image/heic', ext: 'heic', test: (b) => b.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|mif1|msf1|hevc)$/.test(b.toString('ascii', 8, 12)) },
  { mime: 'application/pdf', ext: 'pdf', test: (b) => b.toString('ascii', 0, 5) === '%PDF-' },
];

@Injectable()
export class CustomerDocumentsService {
  private readonly logger = new Logger(CustomerDocumentsService.name);
  private readonly root: string;

  constructor(
    @InjectRepository(CustomerDocument) private readonly docs: Repository<CustomerDocument>,
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
    config: ConfigService,
  ) {
    this.root = resolve(config.get<string>('UPLOADS_DIR') ?? './uploads');
  }

  list(customerId: number) {
    return this.docs.find({ where: { customerId }, relations: { uploadedBy: true }, order: { createdAt: 'ASC' } });
  }

  async upload(customerId: number, kind: CustomerDocumentKind, file: { filename: string; buffer: Buffer }, user: AuthUser) {
    if (!(await this.customers.existsBy({ id: customerId }))) throw new NotFoundException('Cliente no encontrado');
    if (!Object.values(CustomerDocumentKind).includes(kind)) throw new BadRequestException('Tipo de documento inválido');
    if (file.buffer.length === 0) throw new BadRequestException('El archivo está vacío');
    if (file.buffer.length > MAX_DOCUMENT_BYTES) throw new PayloadTooLargeException('El archivo supera los 10 MB');

    const type = SIGNATURES.find((s) => s.test(file.buffer));
    if (!type) throw new BadRequestException('Formato no permitido: subí una foto (JPG, PNG, WEBP, HEIC) o un PDF');

    const storagePath = join('customers', String(customerId), `${randomUUID()}.${type.ext}`);
    const fullPath = this.fullPath(storagePath);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, file.buffer, { mode: 0o600 });

    // Cédula y libreta tienen un solo archivo por lado: el nuevo reemplaza al anterior.
    const previous =
      kind === CustomerDocumentKind.OTHER
        ? []
        : await this.docs.find({ select: { id: true, storagePath: true }, where: { customerId, kind } });

    const saved = await this.docs.save(
      this.docs.create({
        customerId,
        kind,
        storagePath,
        originalName: file.filename.slice(0, 255) || `documento.${type.ext}`,
        mimeType: type.mime,
        size: file.buffer.length,
        uploadedById: user.id,
      }),
    );
    for (const p of previous) await this.removeRecord(p);
    return this.docs.findOne({ where: { id: saved.id }, relations: { uploadedBy: true } });
  }

  /** Devuelve el archivo para mandarlo como respuesta. */
  async open(id: number) {
    const doc = await this.docs.findOne({
      select: { id: true, storagePath: true, mimeType: true, originalName: true, size: true },
      where: { id },
    });
    if (!doc) throw new NotFoundException('Documento no encontrado');
    return { doc, stream: createReadStream(this.fullPath(doc.storagePath)) };
  }

  async remove(id: number) {
    const doc = await this.docs.findOne({ select: { id: true, storagePath: true }, where: { id } });
    if (!doc) throw new NotFoundException('Documento no encontrado');
    await this.removeRecord(doc);
  }

  /** Al borrar un cliente: borra su carpeta (los registros se van por ON DELETE CASCADE). */
  async removeAllFiles(customerId: number) {
    await rm(this.fullPath(join('customers', String(customerId))), { recursive: true, force: true });
  }

  private async removeRecord(doc: Pick<CustomerDocument, 'id' | 'storagePath'>) {
    await this.docs.delete(doc.id);
    await unlink(this.fullPath(doc.storagePath)).catch((e) =>
      this.logger.warn(`No se pudo borrar el archivo ${doc.storagePath}: ${e.message}`),
    );
  }

  /** Ruta absoluta, sin permitir salir de UPLOADS_DIR. */
  private fullPath(relative: string) {
    const full = resolve(this.root, relative);
    if (!full.startsWith(this.root + '/')) throw new BadRequestException('Ruta inválida');
    return full;
  }
}
