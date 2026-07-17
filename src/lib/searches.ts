import { supabase } from './supabase'
import type { Difficulty, SearchRecord, TranslationResult } from '../types'

/**
 * Guarda (o actualiza) una búsqueda en el historial. Si el usuario ya buscó la
 * misma entrada, hace upsert e incrementa hit_count (sirve para rankear
 * palabra de la semana/mes).
 */
export async function saveSearch(userId: string, result: TranslationResult): Promise<void> {
  const { data: existing } = await supabase
    .from('searches')
    .select('hit_count')
    .eq('user_id', userId)
    .eq('input', result.input)
    .maybeSingle()

  const hit_count = (existing?.hit_count ?? 0) + 1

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
      hit_count,
    },
    { onConflict: 'user_id,input' },
  )
  if (error) throw error
}

/** Actualiza solo la dificultad (usado por la clasificación con IA en E8). */
export async function updateDifficulty(id: string, difficulty: Difficulty): Promise<void> {
  const { error } = await supabase.from('searches').update({ difficulty }).eq('id', id)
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
