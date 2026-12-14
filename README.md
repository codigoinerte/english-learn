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
Navegador (React + Vite, estático)
   │
   ├── supabase-js ──► Auth (GoTrue) + REST (PostgREST) ──► Postgres con RLS
   │
   └── fetch directo ─► proveedores de IA, MyMemory y Unsplash
```

No hay servidor propio. El frontend es un conjunto de archivos estáticos y el backend es Supabase,
ya sea **Supabase cloud** o un **stack Docker autoalojado** (Postgres + GoTrue + PostgREST + nginx)
incluido en [`docker/`](docker/). Las llamadas a los modelos de IA salen **directamente desde el
navegador** del usuario.

- **Frontend:** React 18, Vite, TypeScript, Tailwind 3 y daisyUI 4, React Router.
- **Backend:** Supabase (Auth + Postgres + RLS).
- **IA:** capa multi-proveedor en `src/ai/`.

## Desarrollo local

Requisitos: **Node 18 o superior** y, para el backend local, Docker con Docker Compose.

```bash
git clone https://github.com/<tu-usuario>/english-learn.git
cd english-learn
npm install
```

Elige una de las dos formas de tener el backend.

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

### Opción B: backend en Docker (sin latencia de arranque)

Levanta Postgres, GoTrue, PostgREST, nginx y Mailhog con el mismo esquema y las mismas políticas RLS
que Supabase cloud.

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
2. Levanta el stack:
   ```bash
   docker compose up -d
   ```
   El servicio `db-migrate` crea el esquema, aplica `supabase/schema.sql` y los permisos, y termina.
   Puedes seguirlo con `docker compose logs -f db-migrate`.
3. Vuelve a la raíz y configura el frontend:
   ```bash
   cd ..
   cp .env.example .env
   ```
   ```
   VITE_SUPABASE_URL=http://localhost:8000
   VITE_SUPABASE_ANON_KEY=<el ANON_KEY de docker/.env>
   ```

| Servicio | Dirección (solo `127.0.0.1`) |
|---|---|
| API unificada (nginx → `/auth/v1` y `/rest/v1`) | http://localhost:8000 |
| Postgres (psql, DBeaver) | `localhost:54322` |
| Mailhog (correos de recuperación de contraseña) | http://localhost:8026 |

```bash
docker compose down       # baja el stack y conserva los datos
docker compose down -v    # baja el stack y BORRA los datos
```

> Si tu contexto de Docker apunta a Docker Desktop y este no está corriendo, usa
> `docker --context default compose ...`.

### Iniciar el frontend

```bash
npm run dev      # http://localhost:5173
```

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
5. Aplica el cambio con `docker compose up -d gotrue`.

Con Supabase cloud se activa en **Authentication → Providers → Google**.

### Conectar la IA (opcional)

En la app: **Ajustes → proveedor → API key → modelo → Probar conexión**. Los modelos de Gemini deben ser
de la familia `gemini-3.x`. En Ajustes también puedes pegar una Access Key gratuita de Unsplash para las
imágenes (https://unsplash.com/developers).

## Despliegue en un VPS

Esta guía despliega todo en **un solo dominio** con HTTPS automático:

```
https://tudominio.com/              → archivos estáticos (frontend)
https://tudominio.com/auth/v1/*     → GoTrue   ┐ por nginx (contenedor),
https://tudominio.com/rest/v1/*     → PostgREST┘ solo accesible desde el propio servidor
```

[Caddy](https://caddyserver.com/) corre en el servidor, obtiene el certificado de Let's Encrypt y
reparte el tráfico. Al ser un único dominio no hay problemas de CORS. Los servicios de Docker solo
escuchan en `127.0.0.1`: desde Internet únicamente se ven los puertos 80 y 443.

**Requisitos:** un VPS con Ubuntu 22.04 o 24.04 (el stack completo usa unos 90 MB de RAM, así que 1 GB
alcanza), un dominio con un registro `A` apuntando a la IP del servidor, y acceso por SSH.

### 1. Preparar el servidor

```bash
# Firewall: solo SSH, HTTP y HTTPS
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable

# Docker con el plugin Compose: https://docs.docker.com/engine/install/ubuntu/
# Caddy:                        https://caddyserver.com/docs/install#debian-ubuntu-raspbian
```

> Docker publica sus puertos saltándose `ufw`. Por eso `docker-compose.yml` enlaza todo a
> `127.0.0.1`: no cambies esos puertos a `0.0.0.0` o `"54322:5432"`, porque expondrías Postgres a Internet.

### 2. Clonar y configurar el backend

```bash
sudo mkdir -p /opt/english-learn && sudo chown $USER /opt/english-learn
git clone https://github.com/<tu-usuario>/english-learn.git /opt/english-learn
cd /opt/english-learn/docker
cp .env.example .env
chmod 600 .env
```

Edita `docker/.env`. Genera `JWT_SECRET`, `POSTGRES_PASSWORD`, `ANON_KEY` y `SERVICE_ROLE_KEY` como en
la [Opción B](#opción-b-backend-en-docker-sin-latencia-de-arranque) **con valores nuevos, nunca los de
desarrollo**, y agrega las variables de producción:

```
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

> **Correo:** sin SMTP, el correo de recuperación de contraseña se queda en Mailhog y nadie lo recibe.
> Si todavía no tienes un SMTP (Resend, Brevo, Amazon SES, etc.), deja `MAILER_AUTOCONFIRM=true` y las
> variables `SMTP_*` sin definir: las cuentas de correo no se verificarán y la recuperación de contraseña
> no funcionará, pero el inicio de sesión con Google no se ve afectado.

### 3. Levantar el backend

```bash
docker compose up -d
docker compose logs db-migrate     # debe terminar sin errores
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/auth/v1/health    # 200
```

### 4. Compilar el frontend

Las variables `VITE_*` se **incrustan en el bundle durante el build**, así que se definen antes de
compilar. La `anon key` es pública por diseño: protege RLS, no es un secreto. La
`SERVICE_ROLE_KEY` nunca debe ir en una variable `VITE_*`.

```bash
cd /opt/english-learn
cat > .env <<'EOF'
VITE_SUPABASE_URL=https://tudominio.com
VITE_SUPABASE_ANON_KEY=<el ANON_KEY de docker/.env>
EOF

# Compila con un contenedor de Node: no hace falta instalar Node en el servidor
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD":/app -w /app node:20-alpine sh -c "npm ci && npm run build"

sudo mkdir -p /var/www/english-learn
sudo rsync -a --delete dist/ /var/www/english-learn/
```

### 5. Configurar Caddy

Crea `/etc/caddy/Caddyfile`:

```caddyfile
tudominio.com {
	encode zstd gzip

	header {
		X-Content-Type-Options nosniff
		Referrer-Policy strict-origin-when-cross-origin
		X-Frame-Options DENY
	}

	handle /auth/v1/* {
		reverse_proxy 127.0.0.1:8000
	}
	handle /rest/v1/* {
		reverse_proxy 127.0.0.1:8000
	}

	handle {
		root * /var/www/english-learn
		@assets path /assets/*
		header @assets Cache-Control "public, max-age=31536000, immutable"
		try_files {path} /index.html
		file_server
	}
}
```

El `try_files ... /index.html` hace que las rutas de React Router (`/history`, `/words`…) funcionen
al recargar la página. Aplica la configuración:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

### 6. Configurar Google OAuth para producción

En Google Cloud Console, dentro del mismo cliente OAuth:

1. Agrega el **URI de redirección autorizado** `https://tudominio.com/auth/v1/callback`
   (puedes dejar también el de `localhost` para desarrollo).
2. En **Pantalla de consentimiento de OAuth**, pasa el estado de publicación a **En producción**. En
   "Testing" solo pueden entrar los usuarios de prueba que agregaste.

Si cambiaste `GOOGLE_CLIENT_ID` o `GOOGLE_SECRET`, reinicia GoTrue: `docker compose up -d gotrue`.

### 7. Verificar

```bash
curl -s -o /dev/null -w "app  %{http_code}\n" https://tudominio.com/
curl -s -o /dev/null -w "auth %{http_code}\n" https://tudominio.com/auth/v1/health
curl -s https://tudominio.com/rest/v1/searches \
  -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <ANON_KEY>"      # debe responder []
curl -s -o /dev/null -w "db   %{http_code}\n" --max-time 3 http://<IP-DEL-VPS>:54322   # no debe conectar
```

Después abre el sitio, entra con Google y haz una traducción.

### Actualizar a una versión nueva

```bash
cd /opt/english-learn
git pull

# Si cambió supabase/schema.sql, aplícalo y recarga el caché de esquema de PostgREST
cd docker
docker compose run --rm db-migrate
docker compose exec db psql -U postgres -c "NOTIFY pgrst, 'reload schema';"
cd ..

# Recompila y publica el frontend
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD":/app -w /app node:20-alpine sh -c "npm ci && npm run build"
sudo rsync -a --delete dist/ /var/www/english-learn/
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
| Google responde "acceso bloqueado" o "app no verificada" | La pantalla de consentimiento sigue en "Testing" y tu correo no es usuario de prueba |
| `Failed to fetch` al iniciar sesión | `VITE_SUPABASE_URL` se compiló con `localhost` o con otro dominio: corrige `.env` y recompila |
| Tras iniciar sesión vuelve a `/login` o a una URL rara | `SITE_URL` no coincide con el dominio real (revisa también `GOTRUE_URI_ALLOW_LIST`) |
| Recargar `/history` da 404 | Falta `try_files {path} /index.html` en el Caddyfile |
| `PGRST200` / "Could not find a relationship" | Cambió el esquema: ejecuta el `NOTIFY pgrst, 'reload schema'` |
| `rest` reinicia unas veces al arrancar por primera vez | Normal: espera a que `db-migrate` cree el rol `authenticator` y se recupera solo |
| `docker compose` falla con `docker.sock` de Docker Desktop | Usa `docker --context default compose ...` |

## Variables de entorno

**Frontend** (`.env` en la raíz, se leen en tiempo de build):

| Variable | Descripción |
|---|---|
| `VITE_SUPABASE_URL` | URL de la API de Supabase. Local: `http://localhost:8000`. VPS: `https://tudominio.com` |
| `VITE_SUPABASE_ANON_KEY` | `anon key` (pública). No incluyas nunca la `service_role` |

**Backend Docker** (`docker/.env`, ignorado por git):

| Variable | Obligatoria | Descripción |
|---|---|---|
| `JWT_SECRET` | Sí | Secreto con el que se firman los tokens. `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | Sí | Contraseña de Postgres. `openssl rand -hex 16` |
| `POSTGRES_DB` | No | Nombre de la base (por defecto `postgres`) |
| `ANON_KEY`, `SERVICE_ROLE_KEY` | Sí | JWT HS256 firmados con `JWT_SECRET` (roles `anon` y `service_role`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET` | Para Google | Credenciales del cliente OAuth |
| `SITE_URL` | En producción | URL pública de la app (por defecto `http://localhost:5173`) |
| `API_EXTERNAL_URL` | En producción | URL pública de la API (por defecto `http://localhost:8000`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL` | En producción | SMTP para correos (por defecto Mailhog) |
| `MAILER_AUTOCONFIRM` | No | `true` no verifica correos (por defecto). En producción con SMTP, `false` |

Las API keys de IA y de Unsplash **no** van en variables de entorno: cada usuario las configura en la app.

## Estructura del proyecto

```
src/
  ai/            motor de IA: provider.ts (multi-proveedor), prompts.ts, translate.ts,
                 classify.ts (CEFR), activities.ts
  auth/          AuthProvider (sesión, Google, correo)
  components/    TranslationCard, ChatPanel, ActivityRunner, LevelChart, Gate, Dropdown…
  lib/           acceso a datos: supabase, searches, activities, settings, images, localHistory
  routes/        Translator, History, WordsHub, Activities, Settings, Login, ResetPassword
  theme/         tema claro/oscuro (daisyUI)
  translation/   estado global de la traducción actual
supabase/        schema.sql: tablas, RLS y triggers (idempotente)
docker/          backend autoalojado: compose, nginx, SQL de inicialización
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
