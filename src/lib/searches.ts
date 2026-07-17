import { supabase } from './supabase'
import type { SearchRecord, TranslationResult } from '../types'

/**
 * Guarda (o actualiza) una búsqueda en el historial. Si el usuario ya buscó la
 * misma entrada (case-insensitive), hace upsert y suma al hit_count.
 */
export async function saveSearch(
  userId: string,
  result: TranslationResult,
): Promise<void> {
  const { error } = await supabase.from('searches').upsert(
    {
      user_id: userId,
      input: result.input,
      source_lang: result.detectedLang,
      target_lang: result.targetLang,
      type: result.type,
      result,
      used_ai: result.enriched,
      difficulty: result.difficulty ?? null,
    },
    { onConflict: 'user_id,input' },
  )
  if (error) throw error
}

export async function listSearches(userId: string): Promise<SearchRecord[]> {
  const { data, error } = await supabase
    .from('searches')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as SearchRecord[]
}

export async function deleteSearch(id: string): Promise<void> {
  const { error } = await supabase.from('searches').delete().eq('id', id)
  if (error) throw error
}
