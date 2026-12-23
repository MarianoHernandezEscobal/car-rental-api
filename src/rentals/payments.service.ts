import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../common/auth.decorators';
import { round2 } from '../common/decimal.transformer';
import { CreatePaymentDto } from './dto/rental.dto';
import { Payment, PaymentMethod, PaymentType } from './payment.entity';
import { Rental } from './rental.entity';
import { RentalsService } from './rentals.service';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    private readonly rentals: RentalsService,
  ) {}

  async create(rentalId: number, dto: CreatePaymentDto, user: AuthUser) {
    await this.dataSource.transaction(async (em) => {
      const rental = await em.findOne(Rental, { where: { id: rentalId }, lock: { mode: 'pessimistic_write' } });
      if (!rental) throw new NotFoundException('Alquiler no encontrado');
      const existing = await em.findBy(Payment, { rentalId });
      const { paid, depositHeld } = this.rentals.balance(rental, existing);
      const type = dto.type ?? PaymentType.PAYMENT;
      const amount = round2(dto.amount);

      if (type === PaymentType.REFUND && amount > paid) {
        throw new BadRequestException(`No se puede devolver más de lo cobrado (${paid})`);
      }
      if (type === PaymentType.DEPOSIT_REFUND && amount > depositHeld) {
        throw new BadRequestException(`No se puede devolver más garantía de la que se cobró (${depositHeld})`);
      }

      await em.save(
        em.create(Payment, {
          rentalId,
          type,
          method: dto.method ?? PaymentMethod.CASH,
          amount,
          paidAt: dto.paidAt ? new Date(dto.paidAt) : new Date(),
          reference: dto.reference ?? null,
          notes: dto.notes ?? null,
          createdById: user.id,
        }),
      );
    });
    return this.rentals.findOne(rentalId);
  }

  async remove(id: number) {
    const payment = await this.payments.findOneBy({ id });
    if (!payment) throw new NotFoundException('Pago no encontrado');
    await this.payments.delete(id);
    return this.rentals.findOne(payment.rentalId);
  }
}
