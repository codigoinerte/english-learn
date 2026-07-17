import type { Lang, SearchType } from '../types'

// Palabras muy comunes por idioma para una detección heurística ligera.
const ES_HINTS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'de', 'que', 'y', 'en', 'por', 'para',
  'con', 'no', 'es', 'se', 'su', 'lo', 'como', 'más', 'pero', 'sus', 'le',
  'ya', 'muy', 'sin', 'sobre', 'este', 'esta', 'porque', 'cuando',
])
const EN_HINTS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'it', 'for',
  'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his',
  'by', 'from', 'they', 'we', 'her', 'she', 'or', 'an', 'will', 'my',
])

/**
 * Detecta el idioma de la entrada de forma heurística.
 * Usa caracteres exclusivos del español (á, ñ, ¿, ¡) y frecuencia de stopwords.
 * Suficiente para autodetección; el usuario puede corregir la dirección en la UI.
 */
export function detectLang(text: string): Lang {
  const t = text.toLowerCase()
  if (/[áéíóúñü¿¡]/.test(t)) return 'es'

  const words = t.split(/[^a-záéíóúñü]+/).filter(Boolean)
  let es = 0
  let en = 0
  for (const w of words) {
    if (ES_HINTS.has(w)) es++
    if (EN_HINTS.has(w)) en++
  }
  if (es !== en) return es > en ? 'es' : 'en'
  // Empate: sin marcas de español, asumimos inglés (caso más común de estudio).
  return 'en'
}

export function other(lang: Lang): Lang {
  return lang === 'en' ? 'es' : 'en'
}

/** Clasifica la entrada en palabra / frase / oración. */
export function classifyType(text: string): SearchType {
  const trimmed = text.trim()
  const words = trimmed.split(/\s+/).filter(Boolean)
  if (words.length <= 1) return 'word'
  if (/[.!?]$/.test(trimmed) || words.length > 6) return 'sentence'
  return 'phrase'
}
