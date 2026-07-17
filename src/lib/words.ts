import type { Difficulty, SearchRecord } from '../types'

export type DiffGroup = 'facil' | 'intermedio' | 'dificil'

export const GROUP_LABEL: Record<DiffGroup, string> = {
  facil: 'Fácil (A1–A2)',
  intermedio: 'Intermedio (B1–B2)',
  dificil: 'Difícil (C1–C2)',
}

export const GROUP_ORDER: DiffGroup[] = ['facil', 'intermedio', 'dificil']

/** Mapea el nivel CEFR a un grupo de dificultad, o null si no está clasificado. */
export function groupOf(cefr: Difficulty | null | undefined): DiffGroup | null {
  switch (cefr) {
    case 'A1':
    case 'A2':
      return 'facil'
    case 'B1':
    case 'B2':
      return 'intermedio'
    case 'C1':
    case 'C2':
      return 'dificil'
    default:
      return null
  }
}

export interface Buckets {
  facil: SearchRecord[]
  intermedio: SearchRecord[]
  dificil: SearchRecord[]
  sinClasificar: SearchRecord[]
}

export function bucketByDifficulty(records: SearchRecord[]): Buckets {
  const buckets: Buckets = { facil: [], intermedio: [], dificil: [], sinClasificar: [] }
  for (const r of records) {
    const g = groupOf(r.difficulty)
    if (g) buckets[g].push(r)
    else buckets.sinClasificar.push(r)
  }
  return buckets
}

/**
 * Elige la palabra destacada dentro de una ventana de días: prioriza la más
 * repetida (hit_count) y, a igualdad, la más reciente. null si no hay ninguna
 * en la ventana.
 */
export function pickFeatured(records: SearchRecord[], days: number): SearchRecord | null {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
  const inWindow = records.filter((r) => new Date(r.created_at).getTime() >= cutoff)
  if (inWindow.length === 0) return null
  return [...inWindow].sort((a, b) => {
    if (b.hit_count !== a.hit_count) return b.hit_count - a.hit_count
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })[0]
}
