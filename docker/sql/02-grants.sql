-- Permisos que Supabase cloud aplica automáticamente al provisionar un proyecto.
-- Se corren después de aplicar supabase/schema.sql (ver servicio db-migrate).
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant all on all sequences in schema public to authenticated, service_role;
alter default privileges in schema public grant all on tables to authenticated, service_role;
