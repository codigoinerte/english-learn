#!/bin/sh
# Se ejecuta al arrancar el contenedor (docker-entrypoint.d de la imagen de nginx).
# Escribe /config.js con la configuración pública de la app, para que la MISMA imagen sirva
# para cualquier dominio sin recompilar:
#   SUPABASE_URL       vacío = mismo origen que la app (lo normal con este stack)
#   SUPABASE_ANON_KEY  clave pública (anon); la protección real es RLS
set -eu

target=/usr/share/nginx/html/config.js

check() {
  case "$2" in
    *\"* | *\\* | *"
"*) echo "40-runtime-config: $1 contiene caracteres no permitidos (\" \\ o salto de línea)" >&2; exit 1 ;;
  esac
}
check SUPABASE_URL "${SUPABASE_URL:-}"
check SUPABASE_ANON_KEY "${SUPABASE_ANON_KEY:-}"

printf 'window.__ENV__ = { SUPABASE_URL: "%s", SUPABASE_ANON_KEY: "%s" };\n' \
  "${SUPABASE_URL:-}" "${SUPABASE_ANON_KEY:-}" > "$target"
echo "40-runtime-config: config.js generado (SUPABASE_URL='${SUPABASE_URL:-<mismo origen>}')"
