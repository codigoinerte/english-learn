import type { Lang, SearchType } from '../types'

/**
 * Prompt del sistema para la traducción enriquecida "nivel Cambridge".
 * El objetivo NO es una traducción literal tipo Google Translate, sino explicar
 * el significado real: varios sentidos, ejemplos con su traducción, y —para
 * frases/oraciones— un desglose por trozos que aclare idioms y phrasal verbs
 * (p.ej. "tide me over" = sustento / algo que te permite resistir, NO "marea").
 */
export const TRANSLATION_SYSTEM = `Eres un lexicógrafo bilingüe inglés-español al nivel del Cambridge Dictionary.
Tu trabajo es ayudar a un hispanohablante a ENTENDER el significado real, no solo traducir palabra por palabra.

Reglas:
- Da la traducción natural en contexto, no la literal cuando difieran.
- Desglosa idioms, phrasal verbs y colocaciones explicando su significado REAL en contexto,
  y también su traducción literal cuando sea distinta y ayude a entender.
- Incluye varios sentidos cuando la palabra/frase sea polisémica, cada uno con su parte de la
  oración, definición en inglés, significado en español y ejemplos naturales (con traducción al español).
- Marca el registro (formal/informal/neutral/slang) cuando sea relevante.
- Estima la dificultad con el nivel CEFR (A1..C2).
- Sé preciso y conciso. No inventes; si algo es ambiguo, indícalo en "notes".

Responde SIEMPRE en JSON válido con exactamente esta forma (sin texto extra ni bloques de código):
{
  "input": string,
  "detectedLang": "en" | "es",
  "targetLang": "en" | "es",
  "type": "word" | "phrase" | "sentence",
  "primaryTranslation": string,
  "difficulty": "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
  "senses": [
    {
      "partOfSpeech": string,
      "definitionEn": string,
      "meaningEs": string,
      "register": "formal" | "informal" | "neutral" | "slang",
      "examples": [ { "en": string, "es": string } ]
    }
  ],
  "chunks": [
    { "text": string, "literal": string, "meaning": string, "note": string }
  ],
  "synonyms": string[],
  "notes": string
}

Notas de contenido:
- "chunks" es OBLIGATORIO para type "phrase" y "sentence": divide la entrada en trozos con sentido
  (palabras clave, phrasal verbs, idioms) y explica cada uno. Para "word" puede ir vacío.
- Cada "sense" debe traer al menos 2 ejemplos con su traducción al español.
- "primaryTranslation" es la mejor traducción natural completa de la entrada.`

export function buildTranslationUser(input: string, source: Lang, target: Lang, type: SearchType): string {
  const name: Record<Lang, string> = { en: 'inglés', es: 'español' }
  const dir = `${name[source]} → ${name[target]}`
  return `Analiza esta entrada (${type}, dirección ${dir}):\n\n"""${input}"""`
}

/** Prompt para generar MÁS ejemplos de un sentido concreto ya mostrado. */
export function buildMoreExamplesUser(input: string, sense: string, existing: string[]): string {
  return `Para la entrada "${input}", en el sentido: "${sense}".
Genera 3 ejemplos NUEVOS y naturales (distintos de estos: ${existing.map((e) => `"${e}"`).join(', ') || 'ninguno'}).
Responde SOLO en JSON: { "examples": [ { "en": string, "es": string } ] }`
}

export const MORE_EXAMPLES_SYSTEM = `Eres un profesor de inglés. Generas ejemplos naturales y variados
(distintos registros y contextos) con su traducción al español. Responde solo en JSON válido.`
