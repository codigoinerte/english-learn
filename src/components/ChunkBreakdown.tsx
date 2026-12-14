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
      <div className="mt-2 space-y-3">
        {chunks.map((c, i) => {
          const differs =
            c.literal &&
            c.meaning &&
            c.literal.trim().toLowerCase() !== c.meaning.trim().toLowerCase()
          return (
            <div key={i} className="rounded-2xl bg-neutral p-4 text-neutral-content">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Chunk · "{c.text}"
              </p>
              <p className="mt-1.5 text-sm">
                <span className="font-medium">Significado:</span> {c.meaning}
              </p>
              {differs && (
                <p className="mt-0.5 text-xs opacity-70">
                  <span className="font-medium">Literal:</span> {c.literal}
                </p>
              )}
              {c.note && (
                <p className="mt-1.5 whitespace-normal break-words text-sm leading-snug opacity-90">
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
