// Tipos compartidos de la app

export type Provider = 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'custom'

export type Lang = 'en' | 'es'

export type SearchType = 'word' | 'phrase' | 'sentence'

/** Nivel CEFR usado como dificultad. */
export type Difficulty = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

export interface UserSettings {
  user_id: string
  provider: Provider | null
  api_key: string | null
  model: string | null
  /** URL base para proveedores OpenAI-compatibles ('custom'). */
  base_url: string | null
  /** Access Key de Unsplash (opcional, para imágenes relacionadas). */
  unsplash_key: string | null
  native_lang: Lang
}

export interface Example {
  en: string
  es: string
}

export interface Sense {
  partOfSpeech: string
  definitionEn: string
  meaningEs: string
  register?: 'formal' | 'informal' | 'neutral' | 'slang'
  examples: Example[]
}

/** Trozo del desglose palabra-por-palabra / frase-por-frase. */
export interface Chunk {
  text: string
  literal: string
  meaning: string
  note?: string
}

/** Resultado estructurado de una traducción enriquecida (guardado en searches.result). */
export interface TranslationResult {
  input: string
  detectedLang: Lang
  targetLang: Lang
  type: SearchType
  primaryTranslation: string
  difficulty?: Difficulty
  senses: Sense[]
  chunks: Chunk[]
  synonyms: string[]
  notes?: string
  /** true si vino de un LLM; false si vino del traductor básico (MyMemory). */
  enriched: boolean
}

// --- Actividades de práctica (E9) ---

/** Opción múltiple: elegir la respuesta correcta. */
export interface McqExercise {
  type: 'mcq'
  question: string
  options: string[]
  answerIndex: number
  explanation?: string
}

/** Completar el hueco de una oración. */
export interface FillExercise {
  type: 'fill'
  /** Oración en inglés con "___" donde va la respuesta. */
  prompt: string
  answer: string
  hint?: string
}

/** Escribir una oración usando la palabra; se evalúa con IA. */
export interface OpenExercise {
  type: 'open'
  prompt: string
}

export type Exercise = McqExercise | FillExercise | OpenExercise

export interface ActivitySet {
  exercises: Exercise[]
}

export interface ActivityRecord {
  id: string
  user_id: string
  search_id: string | null
  kind: string
  payload: ActivitySet
  status: 'new' | 'in_progress' | 'done'
  created_at: string
}

export interface SearchRecord {
  id: string
  user_id: string
  input: string
  source_lang: Lang
  target_lang: Lang
  type: SearchType
  result: TranslationResult
  used_ai: boolean
  difficulty: Difficulty | null
  hit_count: number
  created_at: string
}
