import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../common/auth.decorators';
import { UserRole } from '../users/user.entity';
import { InvoiceQuery, VoidInvoiceDto } from './dto/invoice.dto';
import { InvoicesService } from './invoices.service';

@Controller()
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get('invoices')
  findAll(@Query() q: InvoiceQuery) {
    return this.invoices.findAll(q);
  }

  @Get('invoices/:id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.invoices.findOne(id);
  }

  @Post('rentals/:id/invoice')
  create(@Param('id', ParseIntPipe) rentalId: number, @CurrentUser() user: AuthUser) {
    return this.invoices.createForRental(rentalId, user);
  }

  @Post('invoices/:id/void')
  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  void(@Param('id', ParseIntPipe) id: number, @Body() dto: VoidInvoiceDto) {
    return this.invoices.void(id, dto);
  }
}
