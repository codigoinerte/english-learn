import { chat } from './provider'
import type { ActivitySet, Exercise, TranslationResult, UserSettings } from '../types'

const SYSTEM = `Eres un profesor de inglés que crea ejercicios de práctica para un hispanohablante.
Generas 4 o 5 ejercicios variados y útiles a partir de una palabra o frase en inglés.
Tipos permitidos:
- "mcq": opción múltiple. Campos: question (en español), options (3-4 en inglés o español), answerIndex (0-based), explanation (breve, en español).
- "fill": completar hueco. Campos: prompt (oración en inglés con "___" donde va la respuesta), answer (lo que va en el hueco), hint (pista en español).
- "open": escribir una oración. Campos: prompt (instrucción en español, p.ej. "Escribe una oración usando ...").
Incluye al menos un "mcq" y un "fill". Como máximo un "open".
Responde SOLO en JSON válido: { "exercises": [ ... ] }`

function parseJson<T>(raw: string): T {
  let s = raw.trim()
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) s = fence[1].trim()
  const first = s.indexOf('{')
  const last = s.lastIndexOf('}')
  if (first !== -1 && last !== -1) s = s.slice(first, last + 1)
  return JSON.parse(s) as T
}

function isValid(e: Exercise): boolean {
  if (e.type === 'mcq')
    return Array.isArray(e.options) && e.options.length >= 2 && typeof e.answerIndex === 'number'
  if (e.type === 'fill') return Boolean(e.prompt && e.answer)
  if (e.type === 'open') return Boolean(e.prompt)
  return false
}

/** Genera un set de ejercicios de práctica a partir de una traducción. */
export async function generateActivities(
  result: TranslationResult,
  s: UserSettings,
): Promise<ActivitySet> {
  const meaning = result.senses[0]?.meaningEs ?? result.primaryTranslation
  const raw = await chat({
    provider: s.provider!,
    apiKey: s.api_key!,
    model: s.model ?? '',
    baseUrl: s.base_url,
    system: SYSTEM,
    user: `Crea ejercicios para: "${result.input}" (significado: "${meaning}").`,
    json: true,
    maxTokens: 1500,
  })
  const parsed = parseJson<ActivitySet>(raw)
  const exercises = (parsed.exercises ?? []).filter(isValid)
  if (exercises.length === 0) throw new Error('No se pudieron generar ejercicios.')
  return { exercises }
}

const FEEDBACK_SYSTEM = `Eres un profesor de inglés. Evalúas una oración escrita por un estudiante
hispanohablante. Indica si es correcta, corrige errores y da una versión mejorada.
Responde en español, breve y claro (2-4 líneas).`

/** Evalúa con IA una oración escrita por el usuario (ejercicio "open"). */
export async function evaluateSentence(
  target: string,
  prompt: string,
  sentence: string,
  s: UserSettings,
): Promise<string> {
  return chat({
    provider: s.provider!,
    apiKey: s.api_key!,
    model: s.model ?? '',
    baseUrl: s.base_url,
    system: FEEDBACK_SYSTEM,
    user: `Palabra/frase objetivo: "${target}".\nInstrucción: ${prompt}\nOración del estudiante: "${sentence}"\nEvalúala.`,
    maxTokens: 400,
  })
}
