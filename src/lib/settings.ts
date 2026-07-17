import { supabase } from './supabase'
import type { Provider, UserSettings } from '../types'

/** Lee la configuración del usuario actual (o null si aún no guardó ninguna). */
export async function getSettings(userId: string): Promise<UserSettings | null> {
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data as UserSettings | null
}

export interface SaveSettingsInput {
  userId: string
  provider: Provider | null
  apiKey: string | null
  model: string | null
  baseUrl?: string | null
  unsplashKey?: string | null
  nativeLang?: 'es' | 'en'
}

export async function saveSettings(input: SaveSettingsInput): Promise<void> {
  const { error } = await supabase.from('user_settings').upsert(
    {
      user_id: input.userId,
      provider: input.provider,
      api_key: input.apiKey,
      model: input.model,
      base_url: input.baseUrl ?? null,
      unsplash_key: input.unsplashKey ?? null,
      native_lang: input.nativeLang ?? 'es',
    },
    { onConflict: 'user_id' },
  )
  if (error) throw error
}

/** true si hay proveedor + key configurados (habilita funciones IA). */
export function hasAiKey(s: UserSettings | null): boolean {
  return Boolean(s?.provider && s?.api_key)
}
