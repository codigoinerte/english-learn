import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** true cuando el .env tiene credenciales de Supabase configuradas. */
export const supabaseConfigured = Boolean(url && anonKey)

if (!supabaseConfigured) {
  // Aviso en consola en vez de romper la app: permite ver la UI aunque
  // aún no se haya creado el proyecto Supabase (útil durante E1).
  console.warn(
    '[supabase] Falta VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY en .env. ' +
      'El login y el guardado de datos no funcionarán hasta configurarlos.',
  )
}

export const supabase = createClient(
  url ?? 'http://localhost:54321',
  anonKey ?? 'public-anon-key-placeholder',
)
