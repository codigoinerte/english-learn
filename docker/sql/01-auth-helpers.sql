-- Se aplica DESPUÉS de que gotrue haya creado auth.users (ver servicio db-migrate),
-- nunca en docker-entrypoint-initdb.d: crear el schema `auth` antes de que gotrue
-- arranque interfiere con sus propias migraciones internas (falla creando tipos/
-- columnas que asumen que el schema `auth` no existía todavía).

-- Roles que PostgREST usa para el switch de rol por request (equivalente a lo que
-- Supabase cloud crea automáticamente al provisionar un proyecto).
do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticator') then
    create role authenticator noinherit login password '__AUTHENTICATOR_PASSWORD__';
  end if;
end $$;

grant anon, authenticated, service_role to authenticator;

-- Funciones helper que en Supabase cloud vienen preinstaladas y las policies de
-- supabase/schema.sql dan por sentadas. Leen el JWT que PostgREST setea por request.
create or replace function auth.uid() returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid
$$;

create or replace function auth.role() returns text
language sql stable
as $$
  select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '')
$$;

create or replace function auth.email() returns text
language sql stable
as $$
  select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'email', '')
$$;
