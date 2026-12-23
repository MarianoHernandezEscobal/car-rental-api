import * as Joi from 'joi';

// Si falta una variable obligatoria, la app no arranca y el healthcheck del deploy
// falla: así el deploy automático vuelve solo a la versión anterior.
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(4001),
  TIMEZONE: Joi.string().default('America/Montevideo'),

  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().default(3306),
  DB_NAME: Joi.string().required(),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  // Ejecuta las migraciones pendientes al arrancar (en producción, sí).
  DB_MIGRATIONS_RUN: Joi.boolean().default(true),

  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('12h'),
  // Primer administrador: se crea solo si la tabla de usuarios está vacía.
  ADMIN_EMAIL: Joi.string().email({ tlds: { allow: false } }).optional(),
  ADMIN_PASSWORD: Joi.string().min(8).optional(),

  // Carpeta de las fotos de documentos de clientes (en Docker, un volumen).
  UPLOADS_DIR: Joi.string().default('./uploads'),

  CORS_ORIGIN: Joi.string().default('http://localhost:4000'),
  SWAGGER_ENABLED: Joi.boolean().default(false),

  // Datos del negocio (encabezado de las facturas)
  CURRENCY: Joi.string().length(3).uppercase().default('USD'),
  TAX_RATE: Joi.number().min(0).max(100).default(22),
  PRICES_INCLUDE_TAX: Joi.boolean().default(true),
  BUSINESS_NAME: Joi.string().default('Gema Alquiler de Autos'),
  BUSINESS_TAX_ID: Joi.string().allow('').default(''),
  BUSINESS_ADDRESS: Joi.string().allow('').default(''),
  BUSINESS_PHONE: Joi.string().allow('').default(''),
  BUSINESS_EMAIL: Joi.string().allow('').default(''),
});
