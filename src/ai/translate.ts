import { chat } from './provider'
import {
  TRANSLATION_SYSTEM,
  buildTranslationUser,
  MORE_EXAMPLES_SYSTEM,
  buildMoreExamplesUser,
} from './prompts'
import { classifyType, detectLang, other } from '../lib/lang'
import type { Example, Lang, TranslationResult, UserSettings } from '../types'

/** Extrae un objeto JSON de un texto que podría venir con ``` o texto extra. */
function parseJson<T>(raw: string): T {
  let s = raw.trim()
  // Quita cercas de código ```json ... ```
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) s = fence[1].trim()
  // Recorta al primer { ... último }
  const first = s.indexOf('{')
  const last = s.lastIndexOf('}')
  if (first !== -1 && last !== -1) s = s.slice(first, last + 1)
  return JSON.parse(s) as T
}

/** Traducción básica y gratuita (sin API key) usando MyMemory. */
async function basicTranslate(input: string, source: Lang, target: Lang): Promise<TranslationResult> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    input,
  )}&langpair=${source}|${target}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Traductor básico no disponible (${res.status})`)
  const data = await res.json()
  const translated: string = data?.responseData?.translatedText ?? ''
  // MyMemory devuelve HTTP 200 aunque se haya excedido la cuota diaria; el "aviso" viene disfrazado
  // de traducción en vez de como error real, así que hay que detectarlo a mano.
  if (!translated || /MYMEMORY WARNING/i.test(translated) || data?.responseStatus !== 200) {
    throw new Error(
      'El traductor gratuito alcanzó su límite diario. Probá de nuevo más tarde o configura una API key en Ajustes.',
    )
  }
  return {
    input,
    detectedLang: source,
    targetLang: target,
    type: classifyType(input),
    primaryTranslation: translated,
    senses: [],
    chunks: [],
    synonyms: [],
    enriched: false,
  }
}

/** Traducción enriquecida con el LLM del usuario. */
async function enrichedTranslate(
  input: string,
  source: Lang,
  target: Lang,
  s: UserSettings,
): Promise<TranslationResult> {
  const type = classifyType(input)
  const raw = await chat({
    provider: s.provider!,
    apiKey: s.api_key!,
    model: s.model ?? '',
    baseUrl: s.base_url,
    system: TRANSLATION_SYSTEM,
    user: buildTranslationUser(input, source, target, type),
    json: true,
    maxTokens: 2000,
  })
  const parsed = parseJson<Partial<TranslationResult>>(raw)
  return {
    input,
    detectedLang: (parsed.detectedLang as Lang) ?? source,
    targetLang: (parsed.targetLang as Lang) ?? target,
    type: parsed.type ?? type,
    primaryTranslation: parsed.primaryTranslation ?? '',
    difficulty: parsed.difficulty,
    senses: parsed.senses ?? [],
    chunks: parsed.chunks ?? [],
    synonyms: parsed.synonyms ?? [],
    notes: parsed.notes,
    enriched: true,
  }
}

export interface TranslateOptions {
  /** Fuerza la dirección; si se omite se autodetecta. */
  source?: Lang
}

/**
 * Punto de entrada del traductor.
 * Con proveedor+key configurados usa el LLM (enriquecido); si no, MyMemory (básico).
 */
export async function translate(
  input: string,
  settings: UserSettings | null,
  opts: TranslateOptions = {},
): Promise<TranslationResult> {
  const text = input.trim()
  if (!text) throw new Error('Escribe algo para traducir.')

  const source = opts.source ?? detectLang(text)
  const target = other(source)

  const canEnrich = Boolean(settings?.provider && settings?.api_key)
  if (canEnrich) {
    return enrichedTranslate(text, source, target, settings as UserSettings)
  }
  return basicTranslate(text, source, target)
}

/** Genera más ejemplos para un sentido concreto (requiere key). */
export async function generateMoreExamples(
  input: string,
  senseLabel: string,
  existing: string[],
  s: UserSettings,
): Promise<Example[]> {
  const raw = await chat({
    provider: s.provider!,
    apiKey: s.api_key!,
    model: s.model ?? '',
    baseUrl: s.base_url,
    system: MORE_EXAMPLES_SYSTEM,
    user: buildMoreExamplesUser(input, senseLabel, existing),
    json: true,
    maxTokens: 800,
  })
  const parsed = parseJson<{ examples?: Example[] }>(raw)
  return parsed.examples ?? []
}
