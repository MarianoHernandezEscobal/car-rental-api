import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import multipart from '@fastify/multipart';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    // trustProxy: la app corre detrás de Nginx, así ve la IP real del cliente.
    new FastifyAdapter({ trustProxy: true, bodyLimit: 20 * 1024 * 1024 }),
  );
  const config = app.get(ConfigService);

  // Subida de fotos de documentos (máx. 10 MB por archivo).
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

  // Nginx manda /api/* a este backend sin recortar el prefijo.
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.enableCors({
    origin: config.get<string>('CORS_ORIGIN')?.split(',').map((o) => o.trim()),
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    credentials: true,
  });

  if (config.get<boolean>('SWAGGER_ENABLED')) {
    const doc = new DocumentBuilder()
      .setTitle('Gema API')
      .setDescription('Administración de alquiler de autos')
      .setVersion(process.env.APP_VERSION ?? 'dev')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
  }

  // Docker manda SIGTERM al parar o reemplazar el contenedor: cierra conexiones prolijo.
  app.enableShutdownHooks();

  const port = config.get<number>('PORT') ?? 4001;
  await app.listen(port, '0.0.0.0');
  console.log(
    `Gema API escuchando en ${await app.getUrl()} (${config.get('NODE_ENV')}, versión ${process.env.APP_VERSION ?? 'dev'})`,
  );
}

bootstrap();
