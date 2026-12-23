import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { DocumentType } from '../customer.entity';

// Un string vacío desde el formulario se guarda como null.
const emptyToNull = () => Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : value));

export class CreateCustomerDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName: string;

  @IsOptional()
  @IsEnum(DocumentType)
  documentType?: DocumentType;

  @IsString()
  @MinLength(3)
  @MaxLength(30)
  documentNumber: string;

  @IsOptional() @emptyToNull() @IsEmail() @MaxLength(150)
  email?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(40)
  phone?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(200)
  address?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(80)
  city?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(60)
  country?: string | null;

  @IsOptional() @emptyToNull() @IsDateString({ strict: true })
  birthDate?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(40)
  licenseNumber?: string | null;

  @IsOptional() @emptyToNull() @IsDateString({ strict: true })
  licenseExpiry?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(5000)
  notes?: string | null;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {}
