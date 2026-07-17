import type { Chunk } from '../types'

/**
 * Desglose por trozos de una frase/oración. Resalta cuándo el significado real
 * difiere de la traducción literal (idioms, phrasal verbs).
 */
export default function ChunkBreakdown({ chunks }: { chunks: Chunk[] }) {
  if (!chunks.length) return null
  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold">Desglose por partes</h3>
      <div className="mt-2 space-y-2">
        {chunks.map((c, i) => {
          const differs =
            c.literal &&
            c.meaning &&
            c.literal.trim().toLowerCase() !== c.meaning.trim().toLowerCase()
          return (
            <div key={i} className="rounded-lg border border-base-300 bg-base-200 p-3">
              <span className="font-medium">{c.text}</span>
              <p className="mt-1 text-sm">
                <span className="font-medium">Significado:</span> {c.meaning}
              </p>
              {differs && (
                <p className="mt-0.5 text-xs opacity-60">
                  <span className="font-medium">Literal:</span> {c.literal}
                </p>
              )}
              {c.note && (
                <p className="mt-1.5 whitespace-normal break-words rounded-md bg-primary/15 px-2 py-1 text-xs leading-snug text-primary">
                  {c.note}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
