import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from '../config/typeorm.config';

// Lo usa solo la CLI de TypeORM (npm run migration:*), en desarrollo.
config();

export default new DataSource(
  buildTypeOrmOptions({
    DB_HOST: process.env.DB_HOST ?? '127.0.0.1',
    DB_PORT: process.env.DB_PORT ?? 3307,
    DB_NAME: process.env.DB_NAME ?? 'gema',
    DB_USER: process.env.DB_USER ?? 'gema',
    DB_PASSWORD: process.env.DB_PASSWORD ?? '',
  }),
);
