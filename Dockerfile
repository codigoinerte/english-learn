# syntax=docker/dockerfile:1.7

# ---------------------------------------------------------------------------
# Etapa 1: compilar el frontend. Esta etapa NO llega a la imagen final
# (Node + node_modules pesan cientos de MB; la imagen final solo lleva los estáticos).
# ---------------------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /app

# Primero solo los manifiestos: si no cambian las dependencias, esta capa y la
# instalación salen de caché aunque cambie el código fuente.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

COPY . .
# Sin VITE_* a propósito: la URL de Supabase y la anon key se inyectan al arrancar el
# contenedor (docker/web/40-runtime-config.sh), así la misma imagen sirve para cualquier dominio.
RUN npm run build

# Pre-comprime los estáticos una sola vez (nginx los sirve con gzip_static, sin gastar CPU por
# petición). config.js se excluye: se regenera al arrancar y un .gz viejo lo taparía.
RUN find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.svg' -o -name '*.html' -o -name '*.ico' \) \
      ! -name 'config.js' -exec gzip -9 -k {} +

# ---------------------------------------------------------------------------
# Etapa 2: nginx mínimo, sin root (escucha en 8080).
# ---------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:alpine-slim

COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html
COPY docker/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/web/snippets/ /etc/nginx/snippets/
COPY --chmod=755 docker/web/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh

EXPOSE 8080
