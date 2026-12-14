import { chat } from './provider'
import { updateDifficulty } from '../lib/searches'
import type { Difficulty, UserSettings } from '../types'

const VALID: Difficulty[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

const SYSTEM = `Eres un evaluador de nivel de inglés (marco CEFR).
Para cada palabra o frase en inglés, asigna su nivel de dificultad para un
hispanohablante que aprende inglés, usando A1, A2, B1, B2, C1 o C2.
Responde SOLO en JSON válido con la forma: { "items": [ { "text": string, "level": "A1".."C2" } ] }`

function parseJson<T>(raw: string): T {
  let s = raw.trim()
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) s = fence[1].trim()
  const first = s.indexOf('{')
  const last = s.lastIndexOf('}')
  if (first !== -1 && last !== -1) s = s.slice(first, last + 1)
  return JSON.parse(s) as T
}

/**
 * Clasifica la dificultad CEFR de varias entradas de una sola vez.
 * Devuelve un mapa texto -> nivel (solo para los que devolvió un nivel válido).
 */
export async function classifyDifficulty(
  texts: string[],
  s: UserSettings,
): Promise<Record<string, Difficulty>> {
  if (texts.length === 0) return {}
  const raw = await chat({
    provider: s.provider!,
    apiKey: s.api_key!,
    model: s.model ?? '',
    baseUrl: s.base_url,
    system: SYSTEM,
    user: `Clasifica estas entradas:\n${JSON.stringify(texts)}`,
    json: true,
    maxTokens: 1200,
  })
  const parsed = parseJson<{ items?: { text: string; level: string }[] }>(raw)
  const map: Record<string, Difficulty> = {}
  for (const it of parsed.items ?? []) {
    const level = (it.level ?? '').toUpperCase() as Difficulty
    if (it.text && VALID.includes(level)) map[it.text] = level
  }
  return map
}

/**
 * Clasifica y persiste la dificultad de un backlog de búsquedas sin nivel, en lotes (para no pasarse
 * de tokens por llamada). Usado tanto por el botón manual de clasificar en Palabras como por el
 * backfill automático al configurar la API key por primera vez (ver Ajustes).
 */
export async function classifyBacklog(
  pending: { id: string; input: string }[],
  settings: UserSettings,
  batchSize = 40,
): Promise<void> {
  for (let i = 0; i < pending.length; i += batchSize) {
    const batch = pending.slice(i, i + batchSize)
    const map = await classifyDifficulty(
      batch.map((s) => s.input),
      settings,
    )
    await Promise.all(
      batch.filter((s) => map[s.input]).map((s) => updateDifficulty(s.id, map[s.input])),
    )
  }
}
