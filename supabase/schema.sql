-- ============================================================================
-- English Learn — Esquema de base de datos (Supabase / Postgres)
-- Aplicar en: Supabase Dashboard -> SQL Editor -> New query -> pegar y Run.
-- Idempotente: se puede volver a ejecutar sin romper nada.
-- ============================================================================

-- Trigger genérico para mantener updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- user_settings: configuración de IA por usuario (proveedor + API key + modelo)
-- ---------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  provider    text,
  api_key     text,
  model        text,
  base_url     text,
  unsplash_key text,
  native_lang  text not null default 'es' check (native_lang in ('es', 'en')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Si la tabla ya existía de una versión previa, añade las columnas nuevas.
alter table public.user_settings add column if not exists base_url text;
alter table public.user_settings add column if not exists unsplash_key text;

-- provider admite: openai | anthropic | gemini | openrouter | custom
alter table public.user_settings drop constraint if exists user_settings_provider_check;
alter table public.user_settings
  add constraint user_settings_provider_check
  check (provider is null or provider in ('openai', 'anthropic', 'gemini', 'openrouter', 'custom'));

drop trigger if exists trg_user_settings_updated on public.user_settings;
create trigger trg_user_settings_updated
  before update on public.user_settings
  for each row execute function public.set_updated_at();

alter table public.user_settings enable row level security;

drop policy if exists "own settings" on public.user_settings;
create policy "own settings" on public.user_settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- searches: historial de búsquedas / traducciones (result = JSON estructurado)
-- ---------------------------------------------------------------------------
create table if not exists public.searches (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  input       text not null,
  source_lang text not null check (source_lang in ('es', 'en')),
  target_lang text not null check (target_lang in ('es', 'en')),
  type        text not null default 'word' check (type in ('word', 'phrase', 'sentence')),
  result      jsonb not null,
  used_ai     boolean not null default false,
  difficulty  text,
  hit_count   integer not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Un usuario no repite la misma entrada; se reutiliza vía upsert (onConflict).
-- Constraint sobre columnas planas para que PostgREST pueda usarla como target.
alter table public.searches
  drop constraint if exists searches_user_input_key;
alter table public.searches
  add constraint searches_user_input_key unique (user_id, input);

create index if not exists searches_user_created_idx
  on public.searches (user_id, created_at desc);

drop trigger if exists trg_searches_updated on public.searches;
create trigger trg_searches_updated
  before update on public.searches
  for each row execute function public.set_updated_at();

alter table public.searches enable row level security;

drop policy if exists "own searches" on public.searches;
create policy "own searches" on public.searches
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- activities: actividades de práctica generadas a partir de una búsqueda (E9)
-- ---------------------------------------------------------------------------
create table if not exists public.activities (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  search_id  uuid references public.searches (id) on delete set null,
  kind       text not null,
  payload    jsonb not null,
  status     text not null default 'new' check (status in ('new', 'in_progress', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists activities_user_idx
  on public.activities (user_id, created_at desc);

drop trigger if exists trg_activities_updated on public.activities;
create trigger trg_activities_updated
  before update on public.activities
  for each row execute function public.set_updated_at();

alter table public.activities enable row level security;

drop policy if exists "own activities" on public.activities;
create policy "own activities" on public.activities
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- activity_attempts: historial de intentos de una actividad de práctica
-- ---------------------------------------------------------------------------
create table if not exists public.activity_attempts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  activity_id   uuid not null references public.activities (id) on delete cascade,
  correct_count integer not null default 0,
  total_count   integer not null default 0,
  taken_at      timestamptz not null default now()
);

create index if not exists activity_attempts_activity_idx
  on public.activity_attempts (activity_id, taken_at desc);

create index if not exists activity_attempts_user_idx
  on public.activity_attempts (user_id, taken_at desc);

alter table public.activity_attempts enable row level security;

drop policy if exists "own activity attempts" on public.activity_attempts;
create policy "own activity attempts" on public.activity_attempts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
