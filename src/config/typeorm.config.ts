import { join } from 'path';
import { DataSourceOptions } from 'typeorm';

type DbEnv = {
  DB_HOST: string;
  DB_PORT: number | string;
  DB_NAME: string;
  DB_USER: string;
  DB_PASSWORD: string;
};

// Opciones compartidas entre la app (TypeOrmModule) y la CLI de migraciones (data-source.ts).
// synchronize siempre en false: los cambios de esquema van SOLO por migraciones.
export function buildTypeOrmOptions(env: DbEnv): DataSourceOptions {
  return {
    type: 'mysql',
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    database: env.DB_NAME,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    charset: 'utf8mb4_unicode_ci',
    timezone: 'Z',
    // Las columnas DATE llegan como 'YYYY-MM-DD' (sin corrimientos de zona horaria).
    dateStrings: ['DATE'],
    synchronize: false,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, '..', 'database', 'migrations', '*.{ts,js}')],
    migrationsTableName: 'migrations',
  };
}
