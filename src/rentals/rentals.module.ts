import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from '../customers/customer.entity';
import { Invoice } from '../invoices/invoice.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { Payment } from './payment.entity';
import { PaymentsService } from './payments.service';
import { PricingService } from './pricing.service';
import { Rental } from './rental.entity';
import { RentalsController } from './rentals.controller';
import { RentalsService } from './rentals.service';

@Module({
  imports: [TypeOrmModule.forFeature([Rental, Payment, Vehicle, Customer, Invoice])],
  controllers: [RentalsController],
  providers: [RentalsService, PaymentsService, PricingService],
  exports: [RentalsService],
})
export class RentalsModule {}
