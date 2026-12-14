import { saveSearch } from './searches'
import type { TranslationResult } from '../types'

const KEY = 'english-learn-local-history'
const MAX_ENTRIES = 200

function readAll(): TranslationResult[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

function writeAll(list: TranslationResult[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // storage lleno o deshabilitado (modo privado): no hay nada razonable que hacer, se ignora.
  }
}

/** Guarda (o actualiza) una traducción en el historial local de un usuario invitado. */
export function saveLocalSearch(result: TranslationResult): void {
  const list = readAll().filter((r) => r.input !== result.input)
  list.unshift(result)
  writeAll(list.slice(0, MAX_ENTRIES))
}

export function listLocalSearches(): TranslationResult[] {
  return readAll()
}

export function clearLocalSearches(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // noop
  }
}

export function hasLocalSearches(): boolean {
  return readAll().length > 0
}

/** Sube el historial local al backend (upsert vía saveSearch) y limpia localStorage. Idempotente. */
export async function syncLocalHistory(userId: string): Promise<void> {
  const local = readAll()
  if (local.length === 0) return
  for (const result of local) {
    await saveSearch(userId, result).catch(() => {})
  }
  clearLocalSearches()
}
