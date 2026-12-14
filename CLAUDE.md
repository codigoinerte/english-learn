# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

App web (React + Vite + TypeScript) para **aprender inglés** con un traductor enriquecido "nivel
Cambridge Dictionary": no una traducción literal, sino significado real, varios sentidos, ejemplos EN/ES
y **desglose por trozos** que explica idioms/phrasal verbs (caso guía: `tide me over` = "ir tirando /
sustento", no "marea"). Alrededor: historial cross-device, chat IA, palabras de la semana/mes, actividades
de práctica e imágenes.

## Comandos

```bash
npm run dev        # servidor de desarrollo (Vite, puerto 5173)
npm run build      # tsc -b && vite build (build de producción en dist/)
npm run lint       # tsc --noEmit (chequeo de tipos rápido)
npm run docker:up  # stack completo en Docker (frontend + Postgres + GoTrue + PostgREST) en http://localhost:8000
npm run docker:down / docker:logs
npx tsc -b         # chequeo de tipos con project references (el que usa build)
```

No hay framework de tests configurado. La verificación se hace ejecutando la app y observando el
comportamiento (ver "Verificación").

## Puesta en marcha (dependencias externas)

La app NO funciona sin configuración externa; ambos pasos son acción del usuario, no de código:

1. **Backend**, a elegir. **Docker (recomendado)**: `cp docker/.env.example docker/.env`, generar secretos
   (README) y `npm run docker:up` → todo en http://localhost:8000. **Supabase cloud**: crear proyecto,
   ejecutar `supabase/schema.sql` en el SQL Editor (idempotente) y poner `VITE_SUPABASE_URL` /
   `VITE_SUPABASE_ANON_KEY` en `.env` para `npm run dev`; desactivar "Confirm email" en desarrollo (el
   email integrado de Supabase tiene un rate limit muy bajo).
2. **API key de IA** (opcional): se conecta en la vista Ajustes, no en `.env`. Sin key la app funciona en
   "modo básico" (traductor gratuito MyMemory) y el resto de funciones IA quedan bloqueadas.

## Arquitectura

**100% cliente + Supabase (cloud o el stack de `docker/`). No hay servidor propio de aplicación.** Supabase da auth + Postgres + RLS; los
LLM y APIs externas se llaman **directamente desde el navegador**.

### Motor de IA — el núcleo (`src/ai/`)
- `provider.ts`: abstracción multi-proveedor. Traduce un `provider` a uno de tres "wire protocols":
  `openai` (usado por OpenAI, OpenRouter y `custom` vía `base_url`), `anthropic` (necesita el header
  `anthropic-dangerous-direct-browser-access` para CORS) y `gemini`. Al añadir un proveedor OpenAI-compatible,
  basta con `DEFAULT_BASE_URL` + `wireFor()`. **Los modelos Gemini deben ser `gemini-3.x-*`** (Google
  retiró `1.5` y está devolviendo 404 "no longer available to new users" en `2.5-*` para cuentas
  nuevas). La key va por header `x-goog-api-key`, no por query `?key=` (las keys nuevas con prefijo
  `AQ.` fallan contra el query param en algunas cuentas). Ningún modelo Gemini actual permite apagar
  del todo el "thinking" — solo `thinkingLevel: 'low'` en 3.x (en 2.5 sí existía `thinkingBudget: 0`) —
  así que las llamadas necesitan `maxOutputTokens` generoso o el modelo devuelve `content` vacío con
  `finishReason: MAX_TOKENS` sin haber llegado a escribir la respuesta.
- `prompts.ts`: prompt de sistema que fuerza el JSON estructurado de la traducción (`TranslationResult`).
  Es lo que da la calidad "Cambridge"; `chunks` es obligatorio para frases/oraciones.
- `translate.ts`: orquestador. Con key → LLM enriquecido; sin key → `basicTranslate` (MyMemory, GET público).
  Incluye un `parseJson` tolerante (quita cercas ``` y recorta al primer/último `{}`); **reutilízalo** en
  cualquier función IA nueva que pida JSON.
- `classify.ts` (dificultad CEFR en lote), `activities.ts` (genera ejercicios + evalúa oraciones).

Toda llamada IA recibe la config del usuario (`UserSettings`) y pasa `provider/apiKey/model/baseUrl`.

### Datos (`src/lib/`)
- `supabase.ts`: cliente único; `supabaseConfigured` avisa si falta configuración sin romper la app. La
  config se lee en **runtime** de `window.__ENV__` (`/config.js`, que el contenedor `web` genera al
  arrancar a partir de `ANON_KEY`; sin `SUPABASE_URL` usa `window.location.origin`) y, si no existe, de
  `VITE_SUPABASE_*` (modo `npm run dev`). Así una sola imagen Docker sirve para cualquier dominio.
- `settings.ts`, `searches.ts`, `activities.ts`, `images.ts`: cada uno encapsula el acceso a una tabla o
  API. La **API key del usuario se guarda en `user_settings`** (protegida por RLS) para ser cross-device.
- `searches.saveSearch` hace upsert por `(user_id, input)` e incrementa `hit_count` (usado para rankear
  palabra de la semana/mes en `lib/words.ts`).

### Estado global (providers en `src/main.tsx`, orden importa)
`ThemeProvider` → `AuthProvider` → `TranslationProvider`.
- `theme/ThemeProvider`: temas daisyUI vía `data-theme` (`dark` por defecto / `winter` claro), NO la clase
  `.dark` de Tailwind.
- `auth/AuthProvider`: sesión Supabase, `useAuth()`; `signInWithGoogle()` (OAuth vía GoTrue/Supabase) además de email+contraseña. Las rutas gateadas se envuelven con `components/Gate.tsx` (niveles `account` / `apikey`); ya no existe `ProtectedRoute`.
- `translation/TranslationContext`: mantiene la traducción actual **a nivel de app** para que no se pierda
  al cambiar de vista (se limpia solo con el botón "Limpiar").

### UI
- **daisyUI v4** sobre **Tailwind 3**. NO subir daisyUI a v5 (requiere Tailwind 4). Usa tokens semánticos
  (`bg-base-100/200/300`, `text-primary`, `btn`, `card`, `badge`, `alert`, `chat-bubble`), no colores
  fijos ni variantes `dark:`.
- Los `<select>` nativos se ven mal en oscuro → usar `components/Dropdown.tsx`.
- El chat **no es una ruta**: vive en la vista Traducir como panel lateral (`components/ChatPanel.tsx`) +
  botón flotante, recibe como contexto la traducción actual, sin overlay, cierra solo con botón, y al abrir
  añade `html.chat-open` que empuja el contenido a la izquierda en ≥1024px (regla en `src/index.css`).
- `components/TranslationCard.tsx` es el render central del resultado; `variant="details"` omite la
  traducción principal (que el traductor ya muestra en su panel superior) y `variant="full"` la incluye
  (usado al reabrir del historial). Props opcionales `onPractice` (lanza `ActivityRunner`) y la sección de
  imágenes aparece solo si `settings.unsplash_key`.

### Rutas (`src/App.tsx`)
Todas bajo `Layout` (nav siempre visible). Libres: `/` (Traducir, modo básico sin login), `/login`,
`/reset-password`. Con `Gate level="account"`: `/history`, `/settings`. Con `Gate level="apikey"`
(cuenta + API de IA): `/words`, `/activities`. `*` → `NotFound`.

## Verificación

No hay tests; verifica ejecutando la app. Como las vistas privadas requieren sesión Supabase real, el
patrón usado para screenshots sin login es una **ruta `/preview` temporal** que monta el componente con
datos simulados (crear el archivo + wire en `App.tsx`, capturar con agent-browser en desktop/tablet/móvil,
y **borrarla al terminar** — no debe quedar en el repo ni en commits).

## Convenciones

- La UI está íntegramente en **español**; el contenido de aprendizaje es inglés↔español.
- Cambios de esquema van en `supabase/schema.sql` con `add column if not exists` para mantenerlo
  idempotente (el usuario lo re-ejecuta manualmente).
- `tsc -b` emite `vite.config.js/.d.ts` y `*.tsbuildinfo`: están en `.gitignore`, no los versiones.
