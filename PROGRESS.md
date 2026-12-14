# Progreso del proyecto — English Learn

Registro de lo avanzado: las etapas del plan y las mejoras hechas aparte de él.
Última actualización: 2026-12-14.

## Estado general

- **Roadmap E1–E11: 100% completado.** Todo compila (`npx tsc -b`) y hace build (`npm run build`).
- **Repositorio git** (rama `master`): el roadmap más las mejoras posteriores (actividades, Docker, gating público, login con Google) están commiteados por área.
- **Falta solo configuración del usuario en Supabase** para correr en vivo (ver "Pendiente").

---

## Etapas del plan (MVP + extensiones)

Plan original: `~/.claude/plans/claude-necesito-que-hagas-federated-eagle.md`.
Regla acordada: cada etapa toca **una sola** vista/capacidad; las mejoras posteriores son sub-etapas.

| Etapa | Descripción | Estado |
|------|-------------|--------|
| **E1** | Scaffold Vite + React + TS + Tailwind + React Router | ✅ |
| **E2** | Backend Supabase: `supabase/schema.sql` (tablas + RLS + triggers) | ✅ |
| **E3** | Autenticación: login/registro, rutas protegidas | ✅ |
| **E4** | Ajustes: conectar API key (proveedor + modelo + probar conexión) | ✅ |
| **E5** | Traductor enriquecido nivel Cambridge (sentidos, ejemplos EN/ES, desglose de idioms) + básico gratis (MyMemory) | ✅ |
| **E6** | Historial en Supabase (listar, buscar, reabrir sin gastar IA, borrar) | ✅ |
| **E7** | Chat IA con contexto de la palabra | ✅ |
| **E8** | Palabras de la semana/mes (desde historial) + agrupación por dificultad + clasificación CEFR con IA | ✅ |
| **E9** | Generador de actividades (opción múltiple, completar hueco, escribir oración) con corrección/puntaje y evaluación IA; persiste en `activities` | ✅ |
| **E10** | Imágenes relacionadas con Unsplash (carga bajo demanda, con atribución) | ✅ |
| **E11** | Pulido: `Spinner` de carga consistente y página 404 | ✅ |

---

## Mejoras / ajustes hechos APARTE del plan

Cambios pedidos durante el desarrollo, no contemplados en el roadmap original:

### Tema y UI
- **Dark mode** y luego migración completa a **daisyUI v4** (Tailwind 3) con tokens semánticos.
- Tema **`dark`** por defecto (antes `night`) + tema claro `winter`, con toggle en el navbar.
- Reemplazo de los `<select>` nativos por un **`Dropdown`** propio (los nativos se veían mal en oscuro).
- Rediseño del traductor con **layout tipo Google Translate** (barra de idiomas + dos paneles; detalles
  enriquecidos debajo) y layout **responsive** verificado en desktop/tablet/móvil.

### Chat
- El chat pasó de ser una ruta propia a un **panel lateral derecho** dentro de la vista Traducir, con
  **botón flotante** y contexto de la palabra actual.
- **Sin overlay** y cierre **solo con botón**; al abrir empuja el contenido a la izquierda en pantallas
  grandes (`html.chat-open`) para no tapar nada.

### Autenticación
- **Mostrar/ocultar contraseña** (ojo) en login y reset.
- **Restablecer contraseña**: enlace "¿Olvidaste tu contraseña?" + ruta pública `/reset-password`.

### Proveedores de IA
- **Corrección de Gemini** (los modelos `gemini-1.5-*` y luego `2.5-*` daban 404 → ahora `gemini-3.x-*`).
- Añadidos **OpenRouter** y **Personalizado** (cualquier servidor OpenAI-compatible con `base_url`).

### Correcciones puntuales
- El desglose (`ChunkBreakdown`) mostraba la nota como `badge` de una línea y **cortaba el texto** →
  ahora es texto con wrap.
- Historial/Palabras: mensaje de error **amigable** cuando la BD no está inicializada.
- La traducción **persiste entre vistas** (no se pierde al navegar) vía `TranslationContext`.

---

## Historial de commits

```
b4620ec feat(E11): pulido — spinners de carga y página 404
3bf3a0c feat(E10): imágenes relacionadas con Unsplash
d9fd5f7 feat(E9): generador de actividades de práctica
ffd8849 feat(E8): vista Palabras (semana/mes) + agrupación por dificultad
0a39f39 feat: layout, theming (dark/winter) y ruteo de la app
c0a7f7a feat: traductor enriquecido, historial y chat IA
63b4a47 feat: capa de IA y ajustes (API key propia, multi-proveedor)
c523e93 feat: autenticación (login/registro, rutas protegidas, reset de contraseña)
1da7d33 feat: backend Supabase (esquema + RLS) y cliente
21dfde1 chore: scaffold Vite + React + TS + Tailwind/daisyUI
```

Nota: el historial de commits agrupa por área (los ajustes "aparte del plan" quedaron integrados en el
commit del área correspondiente, no como commits separados, porque el repo se inicializó después de tenerlos).

---

## Pendiente (acción del usuario, NO de código)

Necesario para poder entrar y probar todo en vivo end-to-end:

1. **Ejecutar `supabase/schema.sql`** en el SQL Editor de Supabase (idempotente; incluye `base_url` y
   `unsplash_key`). Esto crea las tablas y arregla los errores 404 / "table not found".
2. **Desactivar "Confirm email"** en Authentication → Email (el correo integrado de Supabase da
   "email rate limit exceeded").
3. (Opcional) Conectar en **Ajustes** una API key de IA para lo enriquecido, y una Access Key de Unsplash
   para las imágenes.

## Posibles siguientes pasos (no iniciados)

- Deploy (Vercel/Netlify) con las variables `VITE_SUPABASE_*`.
- SMTP propio (p. ej. Resend) si se quiere email de confirmación/recuperación fiable en producción.

### ✅ Vista de Actividades (implementado)

Nueva ruta `/activities` (`src/routes/Activities.tsx`, link "Actividades" en el nav) que lista las
prácticas guardadas en `activities` — antes se persistían pero no había forma de verlas.

- `lib/activities.ts`: `listActivities()` trae las actividades con la búsqueda asociada embebida
  (`select=*, search:searches(*)`, relación many-to-one vía `search_id`); `deleteActivity()`.
- `ActivityRunner.tsx` ahora acepta `existingActivity` (retoma el `payload` guardado tal cual, sin
  regenerar con IA) además del flujo original `record` (genera una práctica nueva) — ambos casos
  conviven sin romper los usos existentes en `History.tsx`/`WordsHub.tsx`.
- Maneja el caso de actividad huérfana (`search_id null` por `ON DELETE SET NULL` si se borró la
  búsqueda original): se muestra como "(traducción eliminada)" y sigue siendo revisable.
- Verificado insertando datos de prueba directo en Postgres (in_progress/done/huérfana) y navegando
  la vista con agent-browser: lista correcta, apertura en modo repaso confirmada (cero llamadas a la
  API de IA al abrir), `tsc -b` limpio. La interacción de "Comprobar"/"Terminar" dentro del modal no
  se pudo verificar de punta a punta por inestabilidad de la sesión de navegador compartida en esa
  sesión de trabajo (clicks que a veces no impactaban el elemento real) — la lógica de guardado de
  estado (`setActivityStatus`) es la misma ya usada y probada en el flujo original de generación.

### ✅ Variedad en la generación + historial de intentos (implementado)

Motivado por un reporte real: practicar "chuffed" dos veces daba el mismo ejercicio de opción
múltiple (mismas 4 opciones) ambas veces. Causa raíz: `generateActivities()` no tenía contexto de
lo ya generado antes, y la temperatura de la llamada estaba hardcodeada en 0.3.

- `provider.ts`: `temperature` ahora es opcional en `ChatOptions` (default 0.3 sin cambios para el
  resto de llamadas — traducción, chat, clasificación CEFR siguen igual).
- `ai/activities.ts`: antes de generar, trae los últimos 3 intentos de la misma palabra
  (`listActivitiesForSearch`) y arma un bloque "ejercicios ya usados, no repetir" en el prompt;
  sube la temperatura a 0.85 solo para esta llamada; permite 1-2 ejercicios "open" (antes máx. 1);
  deduplica en cliente comparando tanto el enunciado **como el set de opciones normalizado** de
  cada mcq — el LLM tiende a parafrasear la pregunta pero reciclar las mismas opciones
  (ej. "Angry/Delighted/Confused/Tired" en ambas tandas), así que dedupear solo por texto de
  pregunta no alcanzaba; hace 1 reintento si el resultado deduplicado queda muy corto.
- Nueva tabla `activity_attempts` (fecha + aciertos/total por cada "Terminar"); `recordAttempt()` en
  `lib/activities.ts`, llamado desde `ActivityRunner.finishAndClose` (solo si hay ejercicios
  calificables, es decir no-"open").
- `Activities.tsx`: fila de KPIs arriba (actividades, intentos totales, precisión promedio, racha de
  días consecutivos) + resumen por ítem ("N intentos · último X/Y · fecha").
- **Gotcha de Postgres/PostgREST descubierto**: al agregar una tabla nueva con el stack Docker ya
  corriendo, hace falta `NOTIFY pgrst, 'reload schema';` (o reiniciar el contenedor `rest`) — si no,
  PostgREST devuelve `PGRST200` porque cachea el esquema al arrancar. Documentado en la sección de
  Docker de este archivo.
- **Verificado en vivo** con la key real de Gemini del usuario: generé "chuffed" tres veces
  seguidas — la 1ª y 2ª tanda repitieron el mismo mcq de sinónimo con las mismas 4 opciones
  (confirmó el bug reportado); tras el fix de dedupe por opciones, la 3ª tanda salió con un ángulo
  totalmente distinto (pregunta por el *antónimo*, opciones nuevas, 2 fill con oraciones distintas,
  2 open con contextos más variados). Los KPIs y el resumen por intento se confirmaron con datos
  reales generados por la propia UI (`PATCH .../activities` 204 + `POST .../activity_attempts` 201
  en la red, fila confirmada en Postgres).

### ✅ Chart de nivel practicado por día (implementado)

Pedido de seguimiento: un gráfico con eje Y = niveles CEFR (A1-C2) y eje X = días, para ver en qué
nivel fluctúa el practicante en base a sus resultados.

- `components/LevelChart.tsx`: line chart SVG hecho a mano (sin librería, "liviano" según preferencia
  ya establecida en la sesión de Docker) — 1 sola serie, sin leyenda, gridlines recesivas con las 6
  etiquetas de nivel, línea de 2px + marcador final con ring de superficie, hover con crosshair +
  tooltip (fecha + nivel), todo con los tokens semánticos de daisyUI (`primary`, `base-content`,
  `base-100`) para que ande igual en dark/winter sin código nuevo por tema. Diseñado siguiendo la
  skill de dataviz del proyecto (form → color → marks → interacción → accesibilidad).
- `Activities.tsx`: `computeDailyLevels()` calcula, por día, el promedio ponderado por precisión de
  los intentos de ese día — cada intento aporta `nivel_numérico (A1=1..C2=6) × (aciertos/total)`, y
  el día promedia esas contribuciones. Solo cuenta intentos de palabras con dificultad CEFR ya
  clasificada (`searches.difficulty`); si falta clasificar, ese intento no participa. Se muestra solo
  con 2+ días de datos (con 1 solo día un chart no aporta nada).
- Verificado con datos reales insertados (`tide me over` día 1: 0/1 correcto → contribución 0;
  día 2: `tide me over` 2/2 + `chuffed` 0/3 → promedio del día 2). El chart mostró la línea subiendo
  de A1 (0.0) a A2 (2.0) exactamente como el cálculo a mano, con tooltip funcionando en hover.
  `tsc -b` y `npm run build` limpios.

---

## Backend self-hosted en Docker (alternativa a Supabase cloud)

Motivo: evitar la latencia de arranque ("cold start") del proyecto Supabase cloud cuando está
inactivo. Se agregó un stack local liviano — **Postgres + GoTrue (auth) + PostgREST (REST+RLS) +
nginx + Mailpit** — que replica el mismo esquema (`supabase/schema.sql`) y las mismas policies RLS,
sin tocar el código de la app (`src/lib/supabase.ts`, `src/auth/AuthProvider.tsx`).

### Uso

```bash
cd docker
docker compose up -d          # levanta el stack completo
docker compose down           # lo baja (conserva datos)
docker compose down -v        # lo baja y BORRA los datos (volumen de Postgres)
```

Luego, en `.env` del proyecto (raíz), usar:
```
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_ANON_KEY=<el ANON_KEY generado, ver docker/.env>
```
(el valor de cloud queda comentado arriba en `.env` para volver fácil).

- API unificada en `http://localhost:8000` (nginx enruta `/auth/v1` y `/rest/v1`).
- Postgres accesible directo en `localhost:54322` (psql, DBeaver, extensión de DB del editor) —
  no hay Supabase Studio en este stack liviano.
- Mailhog (emails de recuperación de password en dev) en `http://localhost:8026`.
- `docker/.env` tiene los secretos (`JWT_SECRET`, `ANON_KEY`, etc.) — **gitignored**, no se versiona.

### Verificado end-to-end (agent-browser)

signUp, login, logout, guardar una traducción (persiste en `searches`), Historial, aislamiento RLS
entre dos usuarios distintos (cada uno solo ve sus propios datos), y flujo de "olvidé mi contraseña"
con el email llegando a Mailhog — todo funcionando igual que contra Supabase cloud.

### Notas técnicas para quien retome esto

- GoTrue **no crea el schema `auth`**, lo espera ya creado y vacío (`docker/init-db/00-create-auth-schema.sh`,
  corre una sola vez al crear el volumen). Si se pre-crean tablas/funciones ahí antes de que GoTrue
  arranque, sus migraciones internas fallan.
- GoTrue necesita `?search_path=auth` en su `DATABASE_URL`, si no crea sus tipos/tablas en `public`
  por accidente (bug sutil, costó varias vueltas encontrarlo).
- Las funciones helper `auth.uid()/role()/email()` (que las policies de `schema.sql` dan por
  sentadas) se crean en `docker/sql/01-auth-helpers.sql`, aplicadas por el servicio `db-migrate`
  **después** de que GoTrue ya creó `auth.users` (por las FKs), nunca antes.
- `docker/sql/` (no `docker/init-db/`) es donde van los SQL que solo debe correr `db-migrate` —
  todo lo que esté en `init-db/` lo ejecuta Postgres automáticamente en su primer arranque, así
  que mezclar ambos rompe el orden.
- nginx **no debe agregar headers CORS a las respuestas reales** (solo al `OPTIONS` de preflight):
  GoTrue y PostgREST ya agregan los suyos, y duplicarlos hace que el browser rechace el fetch sin
  error visible más que "Failed to fetch". El `Access-Control-Allow-Headers` del preflight debe
  incluir todos los headers que manda `supabase-js`: `x-client-info`, `x-supabase-api-version`,
  `x-retry-count`, `accept-profile`, `content-profile` (además de los obvios `authorization`,
  `apikey`, `content-type`, `prefer`, `range`) — si falta alguno, el preflight pasa pero la request
  real nunca sale del browser.
- `rest` (PostgREST) puede arrancar antes de que exista el rol `authenticator` (lo crea
  `db-migrate`) y falla unas veces con "password authentication failed"; se recupera solo por su
  propio retry interno una vez que el rol existe — no hace falta reiniciarlo a mano.
- Puerto de Mailhog cambiado a `8026` (host) porque `8025` ya lo usaba otro proyecto
  (`nav360_mailpit`) en esta máquina.
- **PostgREST cachea el esquema al arrancar.** Si agregás una tabla/columna nueva corriendo
  `docker compose run --rm db-migrate` con el stack ya arriba (sin bajar `rest`), las queries que
  la usen van a fallar con `PGRST200 — Could not find a relationship...` hasta que le avises que
  recargue el schema cache:
  ```sql
  -- vía psql (localhost:54322) o cualquier cliente conectado a la DB del stack
  NOTIFY pgrst, 'reload schema';
  ```
  Alternativa: `docker compose restart rest` (reinicia el contenedor, también recarga el cache).

### Migración de datos si ya había usuarios/búsquedas reales en cloud

No se hizo en esta sesión (no había datos reales que migrar). Si hace falta más adelante: dump con
`pg_dump` del schema `public` (y opcionalmente `auth.users`, cuyos hashes bcrypt son compatibles
entre GoTrue cloud y self-hosted) desde el proyecto cloud, restaurar contra `localhost:54322`
después de que `db-migrate` haya corrido.

---

### ✅ Traductor público + gating por niveles cuenta/API key (implementado)

Motivo: bajar la fricción de entrada — antes toda la app (incluido Traducir) exigía cuenta. Ahora
**Traducir es público** (traductor básico gratis, sin login), y el resto se desbloquea en dos
escalones: **cuenta** (Historial básico) y **cuenta + API de IA** (Palabras, Actividades, historial
con ejercicios, chat).

- **Routing**: `Layout` salió de adentro de `ProtectedRoute` (eliminado, reemplazado por
  `components/Gate.tsx`) — el nav es visible siempre. `Gate` envuelve cada ruta gateada
  (`history`/`settings` → `level="account"`; `words`/`activities` → `level="apikey"`) y, si falta
  cuenta o key, muestra el contenido de fondo borroso (`blur-sm pointer-events-none`) con una tarjeta
  centrada indicando qué falta y un link a `/login` o `/settings`.
- **Historial local para invitados**: `lib/localHistory.ts` (localStorage, key
  `english-learn-local-history`, tope 200 entradas) — `Translator.tsx` guarda ahí en vez de Supabase
  cuando `!user`. Al iniciar sesión, `Layout.tsx` sincroniza automáticamente
  (`syncLocalHistory` → upsert vía `saveSearch` ya existente, sin duplicar) y limpia el localStorage.
  No hay UI para *ver* el historial local del invitado — es solo un buffer hasta que se registre
  (Historial ya está gateado por cuenta).
- **Backfill de clasificación CEFR**: `ai/classify.ts` ganó `classifyBacklog()` (extraído del patrón
  de lotes de 40 que ya usaba `WordsHub.tsx`). `Settings.tsx` detecta la transición "no tenía key →
  ahora sí" (`hadKeyOnLoad` ref) y dispara el backfill en background sobre las búsquedas viejas sin
  nivel, para que el historial quede clasificado igual que si la key hubiera estado desde el día 1.
- **`History.tsx`**: agregado el nudge no-bloqueante `ApiKeyGate` cuando falta la key (el botón
  "Practicar" ya estaba gateado por `canEnrich` de antes — no hizo falta una vista separada de
  "historial básico").
- **Fix de MyMemory**: `basicTranslate` no detectaba que MyMemory devuelve HTTP 200 con el texto
  `"MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS..."` cuando se excede la cuota diaria
  — ahora lanza un error claro en vez de mostrar el warning como si fuera la traducción.

**Comparación de APIs de traducción gratuitas** (investigado para no repetir la búsqueda a futuro):

| Proveedor | Key | Cuota sin key | Veredicto |
|---|---|---|---|
| **MyMemory (elegido)** | No | 5.000 caracteres/día **por IP de visitante** (aislada, no compartida entre usuarios de la app) | Ya integrado, API documentada, CORS habilitado. Único con cuota realmente por-visitante — clave para una vista pública multi-usuario sin backend propio. |
| LibreTranslate | No (recomendada) | ~10k req/día documentado, pero la instancia pública reporta captcha/registro en la práctica; usa POST+JSON | Menos confiable para uso 100%-cliente sin servidor propio |
| Lingva Translate | No | Sin documentar oficialmente | Wrapper no-oficial de Google Translate en instancias comunitarias; desarrollo "quieto", instancias descritas como frágiles |
| Google Cloud Translate | Sí + billing | 500k caract./mes | Requiere key — incompatible con el modo público sin configuración |
| Microsoft Translator | Sí | 2M caract./mes | Requiere key — mismo problema |

Deliberadamente **no** se agregó el parámetro `de=<email>` de MyMemory (sube la cuota a 50k/día): ese
parámetro agrupa la cuota de *todos* los usuarios de la app bajo un balde compartido, peor que la
cuota actual aislada por IP para una vista pública.

---

### ✅ Login con Google (implementado, falta configurar credenciales)

El login/registro es ahora un botón **"Continuar con Google"** (`AuthProvider.signInWithGoogle` →
`supabase.auth.signInWithOAuth`); el formulario de correo y contraseña quedó colapsado debajo
("Usar correo y contraseña") como alternativa.

- `docker/docker-compose.yml`: GoTrue con `GOTRUE_EXTERNAL_GOOGLE_*`, leyendo `GOOGLE_CLIENT_ID` y
  `GOOGLE_SECRET` de `docker/.env` (gitignored). Sin valores usa `not-configured` porque GoTrue **no
  arranca** con el provider habilitado y sin client id/secret; el botón solo funciona con credenciales
  reales.
- Pasos del usuario: crear un ID de cliente OAuth "Web" en Google Cloud Console, con URI de redirección
  `http://localhost:8000/auth/v1/callback` (agregar tu correo como usuario de prueba si la pantalla de
  consentimiento está en "Testing"); pegar los valores en `docker/.env`; `docker compose up -d gotrue`.
  En Supabase cloud se activa en Authentication → Providers → Google.

### Auditoría de seguridad (2026-12-14)

- **Secretos:** ninguna key en archivos ni en el historial git; `.env` y `docker/.env` están ignorados y
  los `.env.example` van vacíos.
- **Inyección SQL:** no hay vector. Todo el acceso a datos pasa por supabase-js/PostgREST con
  parámetros (`.eq/.insert/.upsert`, sin `.or()`/`.filter()` con strings interpolados, sin `rpc`, sin SQL
  dinámico ni `SECURITY DEFINER`). La búsqueda del historial es en cliente. Verificado en vivo: `anon`
  no lee ni inserta (RLS) y un filtro con `'; drop table …` se trata como literal.
- **Puntos a endurecer (no explotables hoy):** `activity_attempts.activity_id` y `activities.search_id`
  no validan que la fila referenciada sea del mismo usuario (la policy solo mira `user_id`); no hay
  límite de longitud en `searches.input`; la API key de IA se guarda en texto plano en `user_settings`
  (protegida por RLS, pero legible desde el navegador si hubiera XSS).

---

### ✅ Todo en un solo Docker: frontend + backend (implementado)

Antes había que levantar dos cosas (el stack de `docker/` y `npm run dev`). Ahora `docker compose up -d
--build` (o `npm run docker:up`) levanta **todo**, y con el perfil `https` también el HTTPS del VPS.

- **Contenedor `web`** (reemplaza al antiguo `nginx`): `nginxinc/nginx-unprivileged:alpine-slim`, sin
  root y sin capacidades. Sirve el frontend estático y hace de proxy de `/auth/v1` (GoTrue) y `/rest/v1`
  (PostgREST), así app y API comparten origen. Sigue en el puerto 8000, por lo que el redirect de Google
  (`http://localhost:8000/auth/v1/callback`) no cambió.
- **`Dockerfile` multi-stage** en la raíz: Node compila (con caché de `npm ci` de BuildKit) y solo los
  estáticos pasan a la imagen final (**19.7 MB**). Los estáticos se pre-comprimen con gzip
  (`gzip_static`: el bundle baja de 457 KB a 131 KB). `.dockerignore` deja fuera `.env`, `node_modules`
  y `.git`.
- **Config de runtime, no de build**: `docker/web/40-runtime-config.sh` escribe `/config.js`
  (`window.__ENV__`) al arrancar con `SUPABASE_ANON_KEY` (y `SUPABASE_URL` opcional; vacío = mismo
  origen). `src/lib/supabase.ts` lo lee primero y cae a `VITE_*` en `npm run dev`. Una sola imagen sirve
  para cualquier dominio, sin recompilar. `public/config.js` es el placeholder vacío para desarrollo.
  `config.js` se excluye de la pre-compresión: un `.gz` viejo taparía el generado.
- **Perfiles de Compose** (`COMPOSE_PROFILES` en `docker/.env`): `dev` = Mailpit; `https` = Caddy
  (`docker/Caddyfile`, usa `DOMAIN`) con Let's Encrypt automático.
- **Mailpit en lugar de Mailhog**: 392 MB → 30 MB. Mismos puertos SMTP/UI (UI en `localhost:8026`).
- **nginx robusto al arranque**: `set $upstream` + `resolver 127.0.0.11` resuelve gotrue/rest en cada
  petición; con `proxy_pass` literal nginx no arranca si el upstream aún no existe en el DNS de Docker.
  CORS acotado a `localhost` (solo hace falta para `npm run dev` en :5173); en producción no se concede
  a ningún origen ajeno.
- **`GOTRUE_URI_ALLOW_LIST`** pasa a `SITE_URL/*` + `EXTRA_REDIRECT_URLS` (en desarrollo
  `http://localhost:5173/*`; por defecto, `SITE_URL/*` de nuevo).

**Verificado**: estáticos, SPA fallback, asset inexistente → 404 real, `immutable` en `/assets`,
`no-store` en `config.js`, gzip, proxy de auth y rest (incluida la query del authorize de Google),
preflight CORS (permitido desde `localhost:5173`, denegado a un origen ajeno), proceso sin root
(`CapEff=0`, `NoNewPrivs=1`). **En un navegador real** (agent-browser): carga sin errores de consola,
registro por la UI (`POST /auth/v1/signup`), lectura de `user_settings` y guardado de una traducción
(`POST /rest/v1/searches` → 201, fila confirmada en Postgres). Perfil `https` probado con
`DOMAIN=localhost` (HTTPS con CA interna de Caddy). **No probado**: un VPS real (DNS, Let's Encrypt,
SMTP, Google en producción).

**Gotcha**: el aviso de Compose por `${ANON_KEY}` vacío significa que falta `ANON_KEY` en `docker/.env`;
el contenedor `web` arrancaría con `config.js` sin clave y el login fallaría.
