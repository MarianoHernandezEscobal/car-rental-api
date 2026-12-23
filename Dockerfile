# syntax=docker/dockerfile:1

# ---- deps: dependencias completas para compilar ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- build: compila TypeScript a dist/ ----
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build \
 && npm prune --omit=dev

# ---- runtime: solo lo necesario para correr ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    TZ=America/Montevideo
RUN apk add --no-cache tzdata
WORKDIR /app

# Versión de la imagen (la pone CI con el SHA del commit); aparece en /api/health.
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
LABEL org.opencontainers.image.title="gema-backend" \
      org.opencontainers.image.version=$APP_VERSION

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# Fotos de documentos de clientes: en producción es un volumen de Docker (ver InfraGema).
ENV UPLOADS_DIR=/app/uploads
RUN mkdir -p /app/uploads && chown node:node /app/uploads

USER node
EXPOSE 3000

# start-period cubre el arranque y las migraciones.
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" >/dev/null || exit 1

CMD ["node", "dist/main.js"]
