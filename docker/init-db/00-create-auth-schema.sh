#!/bin/sh
# Corre una sola vez, al crear el volumen (docker-entrypoint-initdb.d).
# GoTrue espera que el schema `auth` YA exista al arrancar (no lo crea él mismo),
# pero debe encontrarlo vacío para correr sus propias migraciones sin conflictos.
# Por eso acá solo se crea el schema — roles y funciones helper se agregan
# DESPUÉS, en el servicio db-migrate, una vez que gotrue ya terminó sus migraciones.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  create schema if not exists auth;
EOSQL
