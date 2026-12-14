import { supabase } from './supabase'
import type { ActivityRecord, ActivitySet, SearchRecord } from '../types'

export interface ActivityAttempt {
  correct_count: number
  total_count: number
  taken_at: string
}

export interface ActivityWithSearch extends ActivityRecord {
  /** La búsqueda asociada (null si se borró: search_id queda en null por ON DELETE SET NULL). */
  search: SearchRecord | null
  attempts: ActivityAttempt[]
}

/** Guarda un set de actividades generado. Devuelve el id creado (o null si falla). */
export async function saveActivity(
  userId: string,
  searchId: string | null,
  payload: ActivitySet,
  status: ActivityRecord['status'] = 'new',
): Promise<string | null> {
  const { data, error } = await supabase
    .from('activities')
    .insert({ user_id: userId, search_id: searchId, kind: 'practice', payload, status })
    .select('id')
    .single()
  if (error) {
    console.warn('No se guardó la actividad:', error.message)
    return null
  }
  return data?.id ?? null
}

/** Marca el estado de una actividad (p.ej. 'done' al terminar). */
export async function setActivityStatus(
  id: string,
  status: ActivityRecord['status'],
): Promise<void> {
  await supabase.from('activities').update({ status }).eq('id', id)
}

/** Lista las actividades guardadas del usuario, con la búsqueda y los intentos asociados embebidos. */
export async function listActivities(userId: string): Promise<ActivityWithSearch[]> {
  const { data, error } = await supabase
    .from('activities')
    .select('*, search:searches(*), attempts:activity_attempts(correct_count, total_count, taken_at)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as ActivityWithSearch[]
}

export async function deleteActivity(id: string): Promise<void> {
  const { error } = await supabase.from('activities').delete().eq('id', id)
  if (error) throw error
}

/** Últimos N intentos (con su payload de ejercicios) para la misma búsqueda del usuario. */
export async function listActivitiesForSearch(
  searchId: string,
  userId: string,
  limit = 3,
): Promise<ActivityRecord[]> {
  const { data, error } = await supabase
    .from('activities')
    .select('*')
    .eq('user_id', userId)
    .eq('search_id', searchId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as ActivityRecord[]
}

/** Registra un intento (fecha + aciertos) al terminar una tanda de práctica. */
export async function recordAttempt(
  activityId: string,
  userId: string,
  correctCount: number,
  totalCount: number,
): Promise<void> {
  const { error } = await supabase
    .from('activity_attempts')
    .insert({ activity_id: activityId, user_id: userId, correct_count: correctCount, total_count: totalCount })
  if (error) console.warn('No se guardó el intento:', error.message)
}
