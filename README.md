# English Learn

Aplicación web para **aprender inglés** con un traductor enriquecido, al nivel de un diccionario
Cambridge: no entrega una traducción literal, sino el significado real, varios sentidos, ejemplos
EN/ES y un **desglose por trozos** que explica idioms y phrasal verbs
(`tide me over` = "ir tirando / sustento", no "marea").

Alrededor del traductor hay historial entre dispositivos, un chat con IA, palabras de la semana y del
mes, actividades de práctica con seguimiento de nivel e imágenes relacionadas.

## Contenido

- [Funcionalidades](#funcionalidades)
- [Arquitectura](#arquitectura)
- [Desarrollo local](#desarrollo-local)
- [Despliegue en un VPS](#despliegue-en-un-vps)
- [Variables de entorno](#variables-de-entorno)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Seguridad](#seguridad)

## Funcionalidades

| Qué | Necesita |
|---|---|
| Traductor básico (MyMemory, gratuito) | Nada, es público |
| Historial local del navegador | Nada, se sincroniza al iniciar sesión |
| Historial en la nube y Ajustes | Cuenta |
| Traducción enriquecida, chat, Palabras (semana/mes), Actividades, imágenes | Cuenta y API key de IA |

- **Traductor enriquecido**: sentidos, ejemplos EN/ES y desglose de idioms con el caso guía `tide me over`.
- **Historial** con búsqueda y reapertura sin gastar IA.
- **Chat** lateral que recibe como contexto la traducción actual y solo responde sobre inglés.
- **Palabras de la semana y del mes**, agrupadas por dificultad CEFR (A1–C2).
- **Actividades**: opción múltiple, completar el hueco y escribir una oración, con corrección, puntaje,
  historial de intentos, racha y un gráfico del nivel practicado por día.
- **Imágenes** relacionadas con Unsplash (opcional).
- **Inicio de sesión con Google** o con correo y contraseña. Temas claro y oscuro.

La IA usa **tu propia API key** (OpenAI, Claude, Gemini, OpenRouter o cualquier servidor compatible con
OpenAI). Se configura en la app, en **Ajustes**, no en el servidor.

## Arquitectura

```
                ┌──────────── contenedor `web` (nginx) ────────────┐
Navegador ────► │  /            frontend estático (React + Vite)   │
                │  /auth/v1/*   ──► gotrue  (autenticación)        │ ──► Postgres con RLS
                │  /rest/v1/*   ──► rest    (PostgREST)            │
                └──────────────────────────────────────────────────┘
   └── fetch directo ─► proveedores de IA, MyMemory y Unsplash
```

No hay servidor propio de aplicación. El frontend es un conjunto de archivos estáticos y el backend es
Supabase: **Supabase cloud**, o el **stack Docker** incluido en [`docker/`](docker/), que levanta todo
(frontend, Postgres, GoTrue y PostgREST) con un solo comando y expone app y API bajo el mismo origen.
Las llamadas a los modelos de IA salen **directamente desde el navegador** del usuario.

- **Frontend:** React 18, Vite, TypeScript, Tailwind 3 y daisyUI 4, React Router.
- **Backend:** Supabase (Auth + Postgres + RLS).
- **IA:** capa multi-proveedor en `src/ai/`.

## Desarrollo local

```bash
git clone https://github.com/<tu-usuario>/english-learn.git
cd english-learn
```

Elige una de las dos formas de ejecutar la app:

| | Requisitos | Qué levanta |
|---|---|---|
| **Opción A:** Supabase cloud | Node 18 o superior | Solo el frontend (`npm run dev`); el backend es tu proyecto de Supabase |
| **Opción B:** todo en Docker | Docker con Docker Compose (no necesitas Node) | Frontend y backend completos con un solo comando |

### Opción A: Supabase cloud

1. Crea un proyecto en https://supabase.com (el plan gratuito sirve).
2. En **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y
   ejecútalo. Es idempotente: puedes volver a ejecutarlo cuando el esquema cambie.
3. En **Authentication → Providers** deja habilitado **Email**. Para pruebas rápidas desactiva
   "Confirm email", porque el correo integrado de Supabase tiene un límite de envíos muy bajo.
4. En **Project Settings → API** copia la **Project URL** y la **anon public key**.
5. Crea el `.env` del frontend:
   ```bash
   cp .env.example .env
   # pega VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
   ```

### Opción B: todo en Docker (recomendada)

**Un solo comando** levanta el frontend y el backend: la app, Postgres, GoTrue (auth) y PostgREST,
con el mismo esquema y las mismas políticas RLS que Supabase cloud. No necesitas Node ni `npm run dev`
para usarla.

1. Crea los secretos:
   ```bash
   cd docker
   cp .env.example .env
   ```
   Edita `docker/.env`:
   - `JWT_SECRET`: `openssl rand -hex 32`
   - `POSTGRES_PASSWORD`: `openssl rand -hex 16`
   - `ANON_KEY` y `SERVICE_ROLE_KEY`: JWT firmados con ese `JWT_SECRET`. Genéralos con este script
     (solo usa Node, sin dependencias):
     ```bash
     JWT_SECRET=<el valor de JWT_SECRET> node -e '
     const c=require("crypto"),b=o=>Buffer.from(JSON.stringify(o)).toString("base64url"),now=Math.floor(Date.now()/1000);
     const sign=role=>{const h=b({alg:"HS256",typ:"JWT"})+"."+b({role,iss:"supabase",iat:now,exp:now+315360000});return h+"."+c.createHmac("sha256",process.env.JWT_SECRET).update(h).digest("base64url")};
     console.log("ANON_KEY="+sign("anon"));console.log("SERVICE_ROLE_KEY="+sign("service_role"));'
     ```
2. Levanta todo (desde `docker/`, o con `npm run docker:up` desde la raíz):
   ```bash
   docker compose up -d --build
   ```
   La primera vez compila la imagen del frontend y descarga las del backend. El servicio `db-migrate`
   crea el esquema, aplica `supabase/schema.sql` y los permisos, y termina.
3. Abre **http://localhost:8000**.

| Servicio | Dirección (solo `127.0.0.1`) |
|---|---|
| App + API (`/auth/v1`, `/rest/v1`) | http://localhost:8000 |
| Postgres (psql, DBeaver) | `localhost:54322` |
| Mailpit, correos de recuperación de contraseña (perfil `dev`) | http://localhost:8026 |

```bash
npm run docker:logs               # sigue los logs (equivale a docker compose logs -f)
docker compose down               # baja el stack y conserva los datos
docker compose down -v            # baja el stack y BORRA los datos
```

Cuando cambies el código del frontend, vuelve a ejecutar `docker compose up -d --build`: solo se
reconstruye lo que cambió (las dependencias salen de la caché de Docker).

> Si tu contexto de Docker apunta a Docker Desktop y este no está corriendo, usa
> `docker --context default compose ...`.

### Ejecutar el frontend con `npm run dev`

Es el modo normal con **Supabase cloud (Opción A)** y un extra opcional con Docker (Opción B) cuando
estás modificando la interfaz y quieres recarga instantánea. Con la Opción B, el stack debe estar
corriendo y el frontend apunta a él:

```bash
npm install
cp .env.example .env     # VITE_SUPABASE_URL=http://localhost:8000 y VITE_SUPABASE_ANON_KEY=<ANON_KEY>
npm run dev              # http://localhost:5173
```

`docker/.env.example` ya permite las redirecciones de `localhost:5173` (`EXTRA_REDIRECT_URLS`) y el
nginx del contenedor acepta peticiones CORS desde `localhost`.

### Inicio de sesión con Google (opcional)

El botón "Continuar con Google" necesita un cliente OAuth. Sin él, la app sigue funcionando con
correo y contraseña.

1. En [Google Cloud Console](https://console.cloud.google.com/) ve a **APIs y servicios →
   Credenciales → Crear credenciales → ID de cliente de OAuth**, tipo **Aplicación web**.
2. Agrega este **URI de redirección autorizado**: `http://localhost:8000/auth/v1/callback`.
3. Si la pantalla de consentimiento está en "Testing", agrega tu correo como usuario de prueba.
4. Pega los valores en `docker/.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_SECRET=...
   ```
5. Aplica el cambio con `docker compose up -d gotrue` (desde `docker/`).

Con Supabase cloud se activa en **Authentication → Providers → Google**.

### Conectar la IA (opcional)

En la app: **Ajustes → proveedor → API key → modelo → Probar conexión**. Los modelos de Gemini deben ser
de la familia `gemini-3.x`. En Ajustes también puedes pegar una Access Key gratuita de Unsplash para las
imágenes (https://unsplash.com/developers).

## Despliegue en un VPS

Todo el stack (frontend, API, base de datos y HTTPS) se levanta con **un solo `docker compose up`**:

```
Internet ──► Caddy :80/:443 (HTTPS automático) ──► web (nginx) ─┬─ /            frontend estático
                                                                ├─ /auth/v1/*  → gotrue ┐ red interna
                                                                └─ /rest/v1/*  → rest   ┘ de Docker
```

Caddy obtiene el certificado de Let's Encrypt y es lo único que escucha en Internet (puertos 80 y
443). El resto de los servicios queda en la red interna de Docker o en `127.0.0.1`. App y API comparten
dominio, así que no hay problemas de CORS.

**Requisitos:** un VPS con Ubuntu 22.04 o 24.04 (el stack completo usa unos 90 MB de RAM, así que 1 GB
alcanza), un dominio con un registro `A` apuntando a la IP del servidor y acceso por SSH. **No necesitas
instalar Node en el servidor**: el frontend se compila dentro de Docker.

### 1. Preparar el servidor

```bash
# Firewall: solo SSH, HTTP y HTTPS
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable

# Docker con el plugin Compose: https://docs.docker.com/engine/install/ubuntu/
```

> Docker publica sus puertos saltándose `ufw`. Por eso `docker-compose.yml` enlaza Postgres, Mailpit y
> la app a `127.0.0.1`: no los cambies a `0.0.0.0`, porque expondrías Postgres a Internet.

### 2. Clonar y configurar

```bash
git clone git@github.com:<tu-usuario>/english-learn.git /opt/english-learn
cd /opt/english-learn/docker
cp .env.example .env
chmod 600 .env
```

Edita `docker/.env`. Genera `JWT_SECRET`, `POSTGRES_PASSWORD`, `ANON_KEY` y `SERVICE_ROLE_KEY` como en
la [Opción B](#opción-b-todo-en-docker-recomendada) **con valores nuevos, nunca los de desarrollo**.
Después ajusta el bloque de producción:

```
COMPOSE_PROFILES=https          # activa Caddy (y no Mailpit)
DOMAIN=tudominio.com
SITE_URL=https://tudominio.com
API_EXTERNAL_URL=https://tudominio.com

GOOGLE_CLIENT_ID=...
GOOGLE_SECRET=...

# SMTP real, para confirmar cuentas y recuperar contraseñas (ver la nota de abajo)
SMTP_HOST=smtp.tuproveedor.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
SMTP_ADMIN_EMAIL=no-reply@tudominio.com
MAILER_AUTOCONFIRM=false
```

Borra la línea `EXTRA_REDIRECT_URLS` (es solo para desarrollo con `npm run dev`).

> **Correo:** sin SMTP, el correo de recuperación de contraseña no llega a nadie. Si todavía no tienes
> uno (Resend, Brevo, Amazon SES, etc.), deja `MAILER_AUTOCONFIRM=true` y las variables `SMTP_*` sin
> definir: las cuentas de correo no se verificarán y la recuperación de contraseña no funcionará, pero
> el inicio de sesión con Google no se ve afectado.

### 3. Configurar Google OAuth para producción

En Google Cloud Console, dentro del mismo cliente OAuth:

1. Agrega el **URI de redirección autorizado** `https://tudominio.com/auth/v1/callback`
   (puedes dejar también el de `localhost` para desarrollo).
2. En **Pantalla de consentimiento de OAuth**, pasa el estado de publicación a **En producción**. En
   "Testing" solo pueden entrar los usuarios de prueba que agregaste.

### 4. Levantar

```bash
docker compose up -d --build
docker compose ps                  # web debe quedar "healthy"
docker compose logs db-migrate     # debe terminar sin errores
```

La primera vez, Caddy tarda unos segundos en obtener el certificado. El frontend no necesita ninguna
variable de compilación: la URL y la `anon key` se inyectan al arrancar el contenedor `web`, de modo que
la misma imagen sirve para cualquier dominio.

### 5. Verificar

```bash
curl -s -o /dev/null -w "app  %{http_code}\n" https://tudominio.com/
curl -s -o /dev/null -w "auth %{http_code}\n" https://tudominio.com/auth/v1/health
curl -s https://tudominio.com/rest/v1/searches \
  -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <ANON_KEY>"      # debe responder []
curl -s -o /dev/null -w "db   %{http_code}\n" --max-time 3 http://<IP-DEL-VPS>:54322   # no debe conectar
```

Después abre el sitio, entra con Google y haz una traducción.

### Usar tu propio proxy en vez de Caddy

Si ya tienes nginx, Traefik u otro proxy en el servidor, no actives el perfil `https`: apúntalo a
`http://127.0.0.1:8000` (puerto configurable con `WEB_PORT`). Con `WEB_BIND=0.0.0.0` el contenedor `web`
queda expuesto directamente por HTTP, algo que solo conviene detrás de un proxy que ponga el TLS.

### Actualizar a una versión nueva

```bash
cd /opt/english-learn
git pull
cd docker
docker compose up -d --build        # reconstruye el frontend y recrea lo que cambió

# Si cambió supabase/schema.sql, aplícalo y recarga el caché de esquema de PostgREST
docker compose run --rm db-migrate
docker compose exec db psql -U postgres -c "NOTIFY pgrst, 'reload schema';"
```

> PostgREST guarda el esquema en caché al arrancar. Sin el `NOTIFY pgrst`, las tablas o relaciones
> nuevas fallan con `PGRST200` hasta que se recargue (también sirve `docker compose restart rest`).

### Copias de seguridad

Todo el estado vive en el volumen de Postgres (usuarios, historial, actividades y API keys de IA).

```bash
cd /opt/english-learn/docker
docker compose exec -T db pg_dump -U postgres postgres | gzip > ~/backup-$(date +%F).sql.gz
```

Prográmalo con `crontab -e` (por ejemplo, a diario) y guarda las copias **fuera del servidor**. Para
restaurar en una base vacía: `gunzip -c backup.sql.gz | docker compose exec -T db psql -U postgres postgres`.

> `docker compose down -v` **borra el volumen** y con él todos los datos. En producción usa
> `docker compose down` a secas.

### Solución de problemas

| Síntoma | Causa probable |
|---|---|
| El botón de Google lleva a un error `redirect_uri_mismatch` | El URI `https://tudominio.com/auth/v1/callback` no está en el cliente OAuth, o `API_EXTERNAL_URL` no coincide con el dominio |
| Tras el login con Google acabas en `localhost:8000` con `bad_oauth_state` | GoTrue sigue con las URLs de desarrollo: define `SITE_URL` y `API_EXTERNAL_URL` con tu dominio en `docker/.env` y recrea con `docker compose up -d gotrue` (un `restart` no relee el `.env`). Comprueba con `curl -s -o /dev/null -D - "https://tudominio.com/auth/v1/authorize?provider=google" \| grep -i location`: el `redirect_uri` debe ser tu dominio |
| Google responde "acceso bloqueado" o "app no verificada" | La pantalla de consentimiento sigue en "Testing" y tu correo no es usuario de prueba |
| `Bind for ...:8000 failed: port is already allocated` | Otro servicio del servidor ya usa ese puerto. Cambia `WEB_PORT` en `docker/.env` (por ejemplo `8010`) y ejecuta `docker compose up -d`. Averigua quién lo usa con `sudo ss -ltnp \| grep :8000` |
| Caddy falla con el mismo error en los puertos 80 o 443 | Ya hay un nginx/Apache en el servidor. No actives el perfil `https`: usa tu proxy apuntando a `http://127.0.0.1:<WEB_PORT>` (ver "Usar tu propio proxy en vez de Caddy") |
| Caddy no obtiene el certificado | El DNS aún no apunta al servidor, o los puertos 80/443 están cerrados o en uso. Revisa `docker compose logs caddy` |
| La app carga pero el login falla con `Failed to fetch` | `web` no tiene `ANON_KEY`: revisa `docker/.env` y que `docker compose logs web` muestre `config.js generado` |
| Tras iniciar sesión vuelve a `/login` o a una URL rara | `SITE_URL` no coincide con el dominio real (revisa también `GOTRUE_URI_ALLOW_LIST`) |
| `PGRST200` / "Could not find a relationship" | Cambió el esquema: ejecuta el `NOTIFY pgrst, 'reload schema'` |
| `rest` reinicia unas veces al arrancar por primera vez | Normal: espera a que `db-migrate` cree el rol `authenticator` y se recupera solo |
| `docker compose` falla con `docker.sock` de Docker Desktop | Usa `docker --context default compose ...` |

### Cómo está optimizado

| Medida | Efecto |
|---|---|
| Build en dos etapas: Node compila, y la imagen final solo lleva los estáticos | La imagen `web` pesa **~20 MB**; Node y `node_modules` no llegan a producción |
| Base `nginx-unprivileged:alpine-slim`, sin root y sin capacidades de Linux | Menor superficie de ataque |
| `.dockerignore` (sin `.env`, `node_modules`, `.git`) | Contexto de build mínimo y ningún secreto en las capas |
| Capa de `npm ci` separada, con caché de BuildKit | Reconstruir tras un cambio de código toma segundos |
| Estáticos pre-comprimidos con gzip (`gzip_static`) | El bundle pasa de 457 KB a 131 KB sin gastar CPU por petición |
| `/assets` con caché de un año (`immutable`); `index.html` y `config.js` sin caché | Visitas repetidas casi sin descargas, y los despliegues nuevos se ven al instante |
| Configuración inyectada al arrancar (`config.js`), no al compilar | Una sola imagen para cualquier dominio, sin rebuild al cambiar de entorno |
| Mailpit en lugar de Mailhog, solo en el perfil `dev` | De 392 MB a 30 MB, y no se instala en producción |
| `db-migrate` reutiliza la imagen de Postgres | Una imagen menos que descargar |

| Imagen | Tamaño |
|---|---|
| `english-learn-web` (frontend + proxy) | 19.7 MB |
| `postgres:15-alpine` (compartida con `db-migrate`) | 305 MB |
| `supabase/gotrue` | 46.5 MB |
| `postgrest/postgrest` | 17.3 MB |
| `caddy:2-alpine` (solo perfil `https`) | 65.3 MB |
| `axllent/mailpit` (solo perfil `dev`) | 29.6 MB |

En ejecución, el stack completo usa unos 90 MB de RAM.

## Variables de entorno

**Docker** (`docker/.env`, ignorado por git). Es el único archivo que necesitas con el stack en Docker:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `JWT_SECRET` | Sí | Secreto con el que se firman los tokens. `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | Sí | Contraseña de Postgres. `openssl rand -hex 16` |
| `POSTGRES_DB` | No | Nombre de la base (por defecto `postgres`) |
| `ANON_KEY`, `SERVICE_ROLE_KEY` | Sí | JWT HS256 firmados con `JWT_SECRET` (roles `anon` y `service_role`). La app solo usa `ANON_KEY` |
| `COMPOSE_PROFILES` | No | `dev` agrega Mailpit; `https` agrega Caddy (producción). Se combinan: `dev,https` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET` | Para Google | Credenciales del cliente OAuth |
| `DOMAIN` | Con `https` | Dominio público para el certificado de Caddy |
| `SITE_URL` | En producción | URL pública de la app (por defecto `http://localhost:8000`) |
| `API_EXTERNAL_URL` | En producción | URL pública de la API; mismo valor que `SITE_URL` con este stack |
| `EXTRA_REDIRECT_URLS` | Solo desarrollo | Redirecciones extra permitidas, p. ej. `http://localhost:5173/*` para `npm run dev` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL` | En producción | SMTP para correos (por defecto Mailpit) |
| `MAILER_AUTOCONFIRM` | No | `true` no verifica correos (por defecto). En producción con SMTP, `false` |
| `WEB_PORT`, `WEB_BIND` | No | Puerto (8000) e interfaz (`127.0.0.1`) donde escucha `web` |
| `HTTP_PORT`, `HTTPS_PORT` | No | Puertos de Caddy (80 y 443) |
| `SUPABASE_URL` | No | Solo si la API vive en otro origen que la app. Vacío = mismo origen |

**Solo para `npm run dev`** (`.env` en la raíz, se lee en tiempo de build de Vite): `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY`. Con el stack en Docker no hacen falta.

Las API keys de IA y de Unsplash **no** van en variables de entorno: cada usuario las configura en la app.

## Estructura del proyecto

```
src/
  ai/            motor de IA: provider.ts (multi-proveedor), prompts.ts, translate.ts,
                 classify.ts (CEFR), activities.ts
  auth/          AuthProvider (sesión, Google, correo)
  components/    TranslationCard, ChatPanel, ActivityRunner, LevelChart, Gate, Dropdown…
  lib/           acceso a datos: supabase (lee la config de runtime), searches, activities, settings…
  routes/        Translator, History, WordsHub, Activities, Settings, Login, ResetPassword
  theme/         tema claro/oscuro (daisyUI)
  translation/   estado global de la traducción actual
public/config.js configuración de runtime (el contenedor `web` la sobrescribe al arrancar)
supabase/        schema.sql: tablas, RLS y triggers (idempotente)
Dockerfile       imagen del frontend (build en dos etapas)
docker/
  docker-compose.yml   stack completo: web, db, gotrue, rest, db-migrate (+ mailpit, caddy)
  web/                 nginx.conf, snippets y script que genera config.js
  Caddyfile            HTTPS automático (perfil https)
  init-db/, sql/       inicialización de Postgres
```

Más detalle de diseño, decisiones y problemas encontrados en [`CLAUDE.md`](CLAUDE.md) y
[`PROGRESS.md`](PROGRESS.md).

## Seguridad

- Todo el acceso a datos pasa por supabase-js/PostgREST con parámetros y por políticas **RLS**:
  cada usuario solo lee y escribe sus propias filas.
- Las **API keys de IA** de cada usuario se guardan en `user_settings`, protegida por RLS, y las
  llamadas a los proveedores se hacen desde el navegador. Usa keys con límite de gasto.
- Nunca subas `.env` ni `docker/.env`: están en `.gitignore`.
- Los puntos pendientes de endurecer se documentan en `PROGRESS.md`, en "Auditoría de seguridad".
