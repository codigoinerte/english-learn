import { createClient } from '@supabase/supabase-js'

/**
 * Configuración de runtime inyectada por /config.js (ver public/config.js y
 * docker/web/40-runtime-config.sh). En el contenedor `web` la genera el arranque, así la misma
 * imagen sirve para cualquier dominio sin recompilar. En `npm run dev` queda vacía.
 */
const runtime = (window as unknown as {
  __ENV__?: { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string }
}).__ENV__

const anonKey = runtime?.SUPABASE_ANON_KEY || (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
// Con config de runtime y sin URL explícita, la API cuelga del mismo origen que la app
// (el contenedor `web` hace de proxy de /auth/v1 y /rest/v1).
const url =
  runtime?.SUPABASE_URL ||
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  (runtime?.SUPABASE_ANON_KEY ? window.location.origin : undefined)

/** true cuando hay credenciales de Supabase configuradas (runtime o .env). */
export const supabaseConfigured = Boolean(url && anonKey)

if (!supabaseConfigured) {
  // Aviso en consola en vez de romper la app: permite ver la UI aunque
  // aún no se haya creado el proyecto Supabase.
  console.warn(
    '[supabase] Falta configurar Supabase: SUPABASE_ANON_KEY en el contenedor web, o ' +
      'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY en .env (modo `npm run dev`). ' +
      'El login y el guardado de datos no funcionarán hasta configurarlos.',
  )
}

export const supabase = createClient(
  url ?? 'http://localhost:54321',
  anonKey ?? 'public-anon-key-placeholder',
)
