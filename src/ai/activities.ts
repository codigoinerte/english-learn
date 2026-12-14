import { chat } from './provider'
import { normalizeText } from '../lib/text'
import { listActivitiesForSearch } from '../lib/activities'
import type { ActivityRecord, ActivitySet, Exercise, TranslationResult, UserSettings } from '../types'

const SYSTEM = `Eres un profesor de inglés que crea ejercicios de práctica para un hispanohablante.
Generas 4 a 6 ejercicios variados y útiles a partir de una palabra o frase en inglés.
Tipos permitidos:
- "mcq": opción múltiple. Campos: question (en español), options (3-4 en inglés o español), answerIndex (0-based), explanation (breve, en español).
- "fill": completar hueco. Campos: prompt (oración en inglés con "___" donde va la respuesta), answer (lo que va en el hueco), hint (pista en español).
- "open": escribir una oración. Campos: prompt (instrucción en español, p.ej. "Escribe una oración usando ...").
Incluye al menos un "mcq" y un "fill". Incluye entre 1 y 2 ejercicios "open" con enunciados
distintos entre sí (distinto contexto, tiempo verbal o registro).
Si se te da una lista de "ejercicios ya usados antes", NO los repitas ni generes variantes triviales
(mismo enunciado con sinónimos superficiales): cambiá el ángulo, el contexto de uso, el registro
(formal/informal) o el tipo de distractor en las opciones.
Responde SOLO en JSON válido: { "exercises": [ ... ] }`

interface SeenItems {
  mcq: string[]
  /** Sets de opciones de mcq normalizadas y ordenadas — el LLM suele parafrasear la pregunta
   * pero reciclar las mismas 3-4 opciones (ej. "Angry/Delighted/Confused/Tired"), así que hay
   * que detectar la repetición también por ahí, no solo por el enunciado. */
  mcqOptionSets: string[]
  fill: string[]
  open: string[]
}

function optionSetKey(options: string[]): string {
  return options.map(normalizeText).sort().join('|')
}

function extractSeen(past: ActivityRecord[]): SeenItems {
  const mcq: string[] = []
  const mcqOptionSets: string[] = []
  const fill: string[] = []
  const open: string[] = []
  for (const a of past) {
    for (const ex of a.payload.exercises) {
      if (ex.type === 'mcq') {
        mcq.push(normalizeText(ex.question))
        mcqOptionSets.push(optionSetKey(ex.options))
      } else if (ex.type === 'fill') fill.push(normalizeText(ex.prompt))
      else open.push(normalizeText(ex.prompt))
    }
  }
  return { mcq, mcqOptionSets, fill, open }
}

function exerciseKey(e: Exercise): string {
  return e.type === 'mcq' ? normalizeText(e.question) : normalizeText(e.prompt)
}

function wasSeenBefore(e: Exercise, seen: SeenItems): boolean {
  if (e.type === 'mcq') {
    return seen.mcq.includes(normalizeText(e.question)) || seen.mcqOptionSets.includes(optionSetKey(e.options))
  }
  const key = exerciseKey(e)
  if (e.type === 'fill') return seen.fill.includes(key)
  return seen.open.includes(key)
}

/** Filtra repetidos contra el historial y entre sí (dentro del mismo set nuevo). */
function dedupe(list: Exercise[], seen: SeenItems): Exercise[] {
  const seenInBatch = new Set<string>()
  const seenOptionSetsInBatch = new Set<string>()
  return list.filter((e) => {
    const key = exerciseKey(e)
    const optKey = e.type === 'mcq' ? optionSetKey(e.options) : null
    if (wasSeenBefore(e, seen) || seenInBatch.has(key) || (optKey && seenOptionSetsInBatch.has(optKey))) {
      return false
    }
    seenInBatch.add(key)
    if (optKey) seenOptionSetsInBatch.add(optKey)
    return true
  })
}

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

/**
 * Genera un set de ejercicios de práctica a partir de una traducción. Si se pasa `searchId`,
 * consulta los últimos intentos de esa misma palabra para evitar repetir ejercicios ya usados
 * (pregunta/oración idéntica entre generaciones sucesivas) — ver PROGRESS.md.
 */
export async function generateActivities(
  result: TranslationResult,
  s: UserSettings,
  searchId?: string,
): Promise<ActivitySet> {
  const meaning = result.senses[0]?.meaningEs ?? result.primaryTranslation
  const past = searchId
    ? await listActivitiesForSearch(searchId, s.user_id, 3).catch(() => [])
    : []
  const seen = extractSeen(past)
  const hasSeen = seen.mcq.length > 0 || seen.fill.length > 0 || seen.open.length > 0
  const avoidBlock = hasSeen
    ? `\n\nEjercicios ya usados antes para esta palabra (evitar repetir o parafrasear trivialmente):\n${JSON.stringify(seen)}`
    : ''

  async function call(extra = ''): Promise<Exercise[]> {
    const raw = await chat({
      provider: s.provider!,
      apiKey: s.api_key!,
      model: s.model ?? '',
      baseUrl: s.base_url,
      system: SYSTEM,
      user: `Crea ejercicios para: "${result.input}" (significado: "${meaning}").${avoidBlock}${extra}`,
      json: true,
      maxTokens: 1800,
      temperature: 0.85,
    })
    return (parseJson<ActivitySet>(raw).exercises ?? []).filter(isValid)
  }

  let exercises = dedupe(await call(), seen)
  if (hasSeen && exercises.length < 3) {
    const retry = dedupe(
      await call(
        '\n\nIMPORTANTE: la respuesta anterior repitió ejercicios ya usados; generá ejercicios completamente distintos.',
      ),
      seen,
    )
    if (retry.length > exercises.length) exercises = retry
  }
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
