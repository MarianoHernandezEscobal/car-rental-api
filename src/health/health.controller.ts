import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Public } from '../common/auth.decorators';

// GET /api/health: lo usan el healthcheck de Docker y el script de deploy.
// Responde 503 si la base no contesta, así un contenedor sin DB no se da por sano.
@Public()
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  async check() {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException({ status: 'error', db: 'down' });
    }
    return {
      status: 'ok',
      db: 'up',
      version: process.env.APP_VERSION ?? 'dev',
      uptime: Math.round(process.uptime()),
    };
  }
}
