import { PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PageQuery } from '../../common/pagination';
import { PaymentMethod, PaymentType } from '../payment.entity';
import { RentalStatus } from '../rental.entity';

const emptyToNull = () => Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : value));

export class ExtraChargeDto {
  @IsString() @MinLength(1) @MaxLength(120)
  description: string;

  /** Puede ser negativo (ej. bonificación puntual). */
  @IsNumber({ maxDecimalPlaces: 2 })
  amount: number;
}

export class QuoteDto {
  @IsInt()
  vehicleId: number;

  @IsDateString()
  startAt: string;

  @IsDateString()
  endAt: string;

  /** Precio por día acordado. Si no viene, se usa el del vehículo. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  dailyRate?: number;

  @IsOptional() @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => ExtraChargeDto)
  extras?: ExtraChargeDto[];

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  discount?: number;
}

export class CreateRentalDto extends QuoteDto {
  @IsInt()
  customerId: number;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(120)
  pickupLocation?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(120)
  returnLocation?: string | null;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  deposit?: number;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(5000)
  notes?: string | null;
}

export class UpdateRentalDto extends PartialType(CreateRentalDto) {}

export class DeliverRentalDto {
  @IsOptional() @IsInt() @Min(0)
  mileageOut?: number;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(20)
  fuelOut?: string | null;
}

export class ReturnRentalDto {
  @IsInt() @Min(0)
  mileageIn: number;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(20)
  fuelIn?: string | null;

  /** Cargos que surgen en la devolución (combustible, daños, día extra...). */
  @IsOptional() @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => ExtraChargeDto)
  extraCharges?: ExtraChargeDto[];
}

export class CancelRentalDto {
  @IsOptional() @IsString() @MaxLength(255)
  reason?: string;
}

export class RentalQuery extends PageQuery {
  @IsOptional() @IsEnum(RentalStatus)
  status?: RentalStatus;

  /** Alquileres que tocan el rango [from, to] (YYYY-MM-DD). */
  @IsOptional() @IsDateString({ strict: true })
  from?: string;

  @IsOptional() @IsDateString({ strict: true })
  to?: string;

  @IsOptional() @IsInt()
  vehicleId?: number;

  @IsOptional() @IsInt()
  customerId?: number;
}

export class CalendarQuery {
  @IsDateString({ strict: true })
  from: string;

  @IsDateString({ strict: true })
  to: string;
}

export class CreatePaymentDto {
  @IsOptional() @IsEnum(PaymentType)
  type?: PaymentType;

  @IsOptional() @IsEnum(PaymentMethod)
  method?: PaymentMethod;

  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01)
  amount: number;

  @IsOptional() @IsDateString()
  paidAt?: string;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(100)
  reference?: string | null;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(255)
  notes?: string | null;
}
