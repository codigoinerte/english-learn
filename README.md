# English Learn

Web para **aprender inglés** con un traductor enriquecido (nivel Cambridge Dictionary):
significados reales, varios sentidos, ejemplos EN/ES y desglose de idioms/phrasal verbs.
Alrededor: historial cross-device, chat con IA, palabras de la semana/mes y actividades de práctica.

- **Frontend:** React + Vite + TypeScript + Tailwind + React Router.
- **Backend:** Supabase (Auth + Postgres + RLS). Sin servidor propio.
- **IA:** la app usa **tu propia API key** (OpenAI / Claude / Gemini) para lo enriquecido.
  Sin key, funciona un traductor básico gratis (MyMemory) y el resto de funciones IA quedan bloqueadas.

## Puesta en marcha

Hay dos formas de tener el backend (auth + Postgres + RLS): **Supabase cloud** (gestionado, cero
mantenimiento, pero con latencia de arranque si el proyecto está inactivo) o un **stack Docker
local** (arranca al instante, mismo esquema y RLS, pensado para desarrollo). Elegí una.

### Opción A — Supabase cloud

1. Entra a https://supabase.com y crea un proyecto (free tier).
2. En **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecútalo.
3. En **Authentication → Providers**, deja habilitado **Email**. (Opcional: para pruebas rápidas,
   desactiva "Confirm email" en Authentication → Sign In / Providers → Email.)
4. En **Project Settings → API**, copia la **Project URL** y la **anon public key**.
5. Configurá el frontend:
   ```bash
   cp .env.example .env
   # edita .env y pega VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (cloud)
   ```

### Opción B — Backend self-hosted en Docker (desarrollo local, sin cold start)

Levanta Postgres + GoTrue (auth) + PostgREST (REST + RLS) + nginx + Mailhog, con el mismo
`supabase/schema.sql` y las mismas policies RLS que cloud. Requiere Docker y Docker Compose.

1. Generá tus propios secretos (no reutilices ejemplos de otro lado):
   ```bash
   cd docker
   cp .env.example .env
   ```
   Editá `docker/.env` con:
   - `JWT_SECRET`: `openssl rand -hex 32`
   - `POSTGRES_PASSWORD`: `openssl rand -hex 16`
   - `ANON_KEY` / `SERVICE_ROLE_KEY`: JWT HS256 firmados con ese `JWT_SECRET`, claim `role: anon` /
     `role: service_role` (ver script Python/Node en [`PROGRESS.md`](PROGRESS.md#backend-self-hosted-en-docker-alternativa-a-supabase-cloud)).
2. Levantá el stack:
   ```bash
   docker compose up -d
   ```
   Esto crea el schema, aplica `../supabase/schema.sql` y los grants automáticamente (servicio
   `db-migrate`, corre una sola vez). Podés seguir el progreso con `docker compose logs -f db-migrate`.
3. Configurá el frontend (desde la raíz del proyecto):
   ```bash
   cd ..
   cp .env.example .env
   ```
   ```
   VITE_SUPABASE_URL=http://localhost:8000
   VITE_SUPABASE_ANON_KEY=<el ANON_KEY que generaste en docker/.env>
   ```

Servicios expuestos: API unificada en `http://localhost:8000` (nginx enruta `/auth/v1` y
`/rest/v1`), Postgres directo en `localhost:54322` (psql/DBeaver — no hay Supabase Studio en este
stack liviano), emails de recuperación de password en Mailhog `http://localhost:8026`.

```bash
docker compose down       # baja el stack, conserva los datos
docker compose down -v    # baja el stack y BORRA los datos (reinicia todo desde cero)
```

Más detalle (por qué está armado así, gotchas encontrados) en
[`PROGRESS.md`](PROGRESS.md#backend-self-hosted-en-docker-alternativa-a-supabase-cloud).

### Instalar y correr el frontend

```bash
npm install
npm run dev
```
Abre http://localhost:5173

### Conectar la IA (opcional, para traducción enriquecida)
En la app: **Ajustes → elegir proveedor (OpenAI/Claude/Gemini) → pegar API key → elegir modelo → probar conexión**.

## Roadmap
Ver el plan por etapas en el archivo de plan. MVP: E1 scaffold · E2 backend · E3 auth ·
E4 ajustes · E5 traductor · E6 historial · E7 chat. Post-MVP: E8 palabras · E9 actividades ·
E10 imágenes · E11 pulido.
