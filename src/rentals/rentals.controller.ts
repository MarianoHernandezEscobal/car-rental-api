import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../common/auth.decorators';
import { UserRole } from '../users/user.entity';
import {
  CalendarQuery,
  CancelRentalDto,
  CreatePaymentDto,
  CreateRentalDto,
  DeliverRentalDto,
  QuoteDto,
  RentalQuery,
  ReturnRentalDto,
  UpdateRentalDto,
} from './dto/rental.dto';
import { PaymentsService } from './payments.service';
import { RentalsService } from './rentals.service';

@Controller()
export class RentalsController {
  constructor(
    private readonly rentals: RentalsService,
    private readonly payments: PaymentsService,
  ) {}

  @Get('dashboard')
  dashboard() {
    return this.rentals.dashboard();
  }

  @Get('rentals')
  findAll(@Query() q: RentalQuery) {
    return this.rentals.findAll(q);
  }

  /** Guía de fechas: GET /api/rentals/calendar?from=2026-12-01&to=2026-12-31 */
  @Get('rentals/calendar')
  calendar(@Query() q: CalendarQuery) {
    return this.rentals.calendar(q);
  }

  /** Calcula el precio sin guardar nada (para el formulario). */
  @Post('rentals/quote')
  @HttpCode(200)
  quote(@Body() dto: QuoteDto) {
    return this.rentals.quote(dto);
  }

  @Get('rentals/:id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.rentals.findOne(id);
  }

  @Post('rentals')
  create(@Body() dto: CreateRentalDto, @CurrentUser() user: AuthUser) {
    return this.rentals.create(dto, user);
  }

  @Patch('rentals/:id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRentalDto) {
    return this.rentals.update(id, dto);
  }

  @Post('rentals/:id/deliver')
  @HttpCode(200)
  deliver(@Param('id', ParseIntPipe) id: number, @Body() dto: DeliverRentalDto) {
    return this.rentals.deliver(id, dto);
  }

  @Post('rentals/:id/return')
  @HttpCode(200)
  returnVehicle(@Param('id', ParseIntPipe) id: number, @Body() dto: ReturnRentalDto) {
    return this.rentals.returnVehicle(id, dto);
  }

  @Post('rentals/:id/cancel')
  @HttpCode(200)
  cancel(@Param('id', ParseIntPipe) id: number, @Body() dto: CancelRentalDto) {
    return this.rentals.cancel(id, dto);
  }

  @Post('rentals/:id/payments')
  addPayment(@Param('id', ParseIntPipe) id: number, @Body() dto: CreatePaymentDto, @CurrentUser() user: AuthUser) {
    return this.payments.create(id, dto, user);
  }

  /** Borrar un pago mal cargado: solo administradores. */
  @Delete('payments/:id')
  @Roles(UserRole.ADMIN)
  removePayment(@Param('id', ParseIntPipe) id: number) {
    return this.payments.remove(id);
  }
}
