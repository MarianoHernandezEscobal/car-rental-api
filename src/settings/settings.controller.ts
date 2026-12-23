import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Datos del negocio y de facturación (se configuran por variables de entorno). */
@Controller('settings')
export class SettingsController {
  constructor(private readonly config: ConfigService) {}

  @Get()
  get() {
    return {
      currency: this.config.get('CURRENCY'),
      taxRate: Number(this.config.get('TAX_RATE')),
      pricesIncludeTax: this.config.get<boolean>('PRICES_INCLUDE_TAX'),
      timezone: this.config.get('TIMEZONE'),
      business: {
        name: this.config.get('BUSINESS_NAME'),
        taxId: this.config.get('BUSINESS_TAX_ID'),
        address: this.config.get('BUSINESS_ADDRESS'),
        phone: this.config.get('BUSINESS_PHONE'),
        email: this.config.get('BUSINESS_EMAIL'),
      },
    };
  }
}
