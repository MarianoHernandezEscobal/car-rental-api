import { BadRequestException, Injectable } from '@nestjs/common';
import { rentalDays } from '../common/dates';
import { round2 } from '../common/decimal.transformer';
import { Vehicle } from '../vehicles/vehicle.entity';
import { ExtraCharge } from './rental.entity';

export type Quote = {
  days: number;
  dailyRate: number;
  baseAmount: number;
  extras: ExtraCharge[];
  extrasAmount: number;
  discount: number;
  total: number;
};

/**
 * Precio de un alquiler:
 *   días (bloques de 24 h desde el retiro, mínimo 1) x precio por día
 *   + cargos extra (silla de bebé, conductor adicional...) - descuento
 * El precio por día lo pone quien carga el alquiler; si no lo pone, se usa el del vehículo.
 */
@Injectable()
export class PricingService {
  quote(
    vehicle: Vehicle,
    startAt: Date,
    endAt: Date,
    opts: { dailyRate?: number; extras?: ExtraCharge[]; discount?: number } = {},
  ): Quote {
    if (endAt <= startAt) throw new BadRequestException('La devolución tiene que ser posterior al retiro');

    const days = rentalDays(startAt, endAt);
    const dailyRate = round2(opts.dailyRate ?? vehicle.dailyRate);
    const baseAmount = round2(days * dailyRate);
    const extras = (opts.extras ?? []).map((e) => ({ description: e.description.trim(), amount: round2(e.amount) }));
    const extrasAmount = round2(extras.reduce((s, e) => s + e.amount, 0));
    const discount = round2(opts.discount ?? 0);
    const gross = round2(baseAmount + extrasAmount);
    if (discount > gross) throw new BadRequestException('El descuento no puede ser mayor que el total');
    return { days, dailyRate, baseAmount, extras, extrasAmount, discount, total: round2(gross - discount) };
  }
}
