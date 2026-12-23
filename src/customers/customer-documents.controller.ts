import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthUser, CurrentUser } from '../common/auth.decorators';
import { CustomerDocumentKind } from './customer-document.entity';
import { CustomerDocumentsService, MAX_DOCUMENT_BYTES } from './customer-documents.service';

@Controller()
export class CustomerDocumentsController {
  constructor(private readonly docs: CustomerDocumentsService) {}

  @Get('customers/:id/documents')
  list(@Param('id', ParseIntPipe) customerId: number) {
    return this.docs.list(customerId);
  }

  /** Subida: multipart/form-data con el campo "file". POST /api/customers/12/documents?kind=ID_FRONT */
  @Post('customers/:id/documents')
  async upload(
    @Param('id', ParseIntPipe) customerId: number,
    @Query('kind') kind: CustomerDocumentKind,
    @Req() req: FastifyRequest,
    @CurrentUser() user: AuthUser,
  ) {
    if (!req.isMultipart()) throw new BadRequestException('Falta el archivo');
    const part = await req.file({ limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 } });
    if (!part) throw new BadRequestException('Falta el archivo');
    let buffer: Buffer;
    try {
      buffer = await part.toBuffer();
    } catch {
      throw new BadRequestException('El archivo supera los 10 MB');
    }
    return this.docs.upload(customerId, kind, { filename: part.filename, buffer }, user);
  }

  /** Descarga (el panel la pide con el token y la muestra como imagen o PDF). */
  @Get('customer-documents/:docId/file')
  async file(@Param('docId', ParseIntPipe) id: number, @Res() reply: FastifyReply) {
    const { doc, stream } = await this.docs.open(id);
    return reply
      .header('Content-Type', doc.mimeType)
      .header('Content-Length', doc.size)
      .header('Content-Disposition', `inline; filename="${encodeURIComponent(doc.originalName)}"`)
      .header('Cache-Control', 'private, no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(stream);
  }

  @Delete('customer-documents/:docId')
  @HttpCode(204)
  remove(@Param('docId', ParseIntPipe) id: number) {
    return this.docs.remove(id);
  }
}
