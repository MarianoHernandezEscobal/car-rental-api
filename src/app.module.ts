import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { envValidationSchema } from './config/env.validation';
import { buildTypeOrmOptions } from './config/typeorm.config';
import { CustomersModule } from './customers/customers.module';
import { HealthModule } from './health/health.module';
import { InvoicesModule } from './invoices/invoices.module';
import { RentalsModule } from './rentals/rentals.module';
import { SettingsController } from './settings/settings.controller';
import { UsersModule } from './users/users.module';
import { VehiclesModule } from './vehicles/vehicles.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // En Docker las variables llegan por el entorno; el .env es solo para desarrollo.
      envFilePath: '.env',
      validationSchema: envValidationSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...buildTypeOrmOptions({
          DB_HOST: config.getOrThrow('DB_HOST'),
          DB_PORT: config.getOrThrow('DB_PORT'),
          DB_NAME: config.getOrThrow('DB_NAME'),
          DB_USER: config.getOrThrow('DB_USER'),
          DB_PASSWORD: config.getOrThrow('DB_PASSWORD'),
        }),
        migrationsRun: config.get<boolean>('DB_MIGRATIONS_RUN'),
        retryAttempts: 10,
        retryDelay: 3000,
      }),
    }),
    HealthModule,
    AuthModule,
    UsersModule,
    CustomersModule,
    VehiclesModule,
    RentalsModule,
    InvoicesModule,
  ],
  controllers: [SettingsController],
})
export class AppModule {}
