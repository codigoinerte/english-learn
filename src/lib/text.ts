/** Normaliza texto para comparaciones tolerantes a mayúsculas/puntuación (respuestas, dedupe). */
export function normalizeText(s: string): string {
  return s.trim().toLowerCase().replace(/[.!?¿¡"']/g, '')
}
