import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PageQuery } from '../../common/pagination';
import { FuelType, Transmission, VehicleCategory, VehicleStatus } from '../vehicle.entity';

const emptyToNull = () => Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : value));

export class CreateVehicleDto {
  @IsString() @MinLength(1) @MaxLength(60)
  brand: string;

  @IsString() @MinLength(1) @MaxLength(60)
  model: string;

  @IsInt() @Min(1950) @Max(2100)
  year: number;

  @IsString() @MinLength(3) @MaxLength(20)
  plate: string;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(30)
  color?: string | null;

  @IsOptional() @IsEnum(VehicleCategory)
  category?: VehicleCategory;

  @IsOptional() @IsEnum(Transmission)
  transmission?: Transmission;

  @IsOptional() @IsEnum(FuelType)
  fuel?: FuelType;

  @IsOptional() @IsInt() @Min(1) @Max(50)
  seats?: number;

  @IsOptional() @IsInt() @Min(0)
  mileage?: number;

  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  dailyRate: number;

  @IsOptional() @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @IsOptional() @emptyToNull() @IsString() @MaxLength(5000)
  notes?: string | null;
}

export class UpdateVehicleDto extends PartialType(CreateVehicleDto) {}

export class VehicleQuery extends PageQuery {
  @IsOptional() @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @IsOptional() @IsEnum(VehicleCategory)
  category?: VehicleCategory;
}
