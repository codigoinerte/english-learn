import { supabase } from './supabase'
import type { ActivityRecord, ActivitySet } from '../types'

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
