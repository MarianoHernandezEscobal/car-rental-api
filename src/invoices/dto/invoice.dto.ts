import { IsDateString, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PageQuery } from '../../common/pagination';
import { InvoiceStatus } from '../invoice.entity';

export class InvoiceQuery extends PageQuery {
  @IsOptional() @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @IsOptional() @IsDateString({ strict: true })
  from?: string;

  @IsOptional() @IsDateString({ strict: true })
  to?: string;
}

export class VoidInvoiceDto {
  @IsString() @MinLength(3) @MaxLength(255)
  reason: string;
}
