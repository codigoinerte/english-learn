import { useState } from 'react'
import type { Example, TranslationResult, UserSettings } from '../types'
import { generateMoreExamples } from '../ai/translate'
import ExampleList from './ExampleList'
import ChunkBreakdown from './ChunkBreakdown'
import ApiKeyGate from './ApiKeyGate'
import ImagesSection from './ImagesSection'

interface Props {
  result: TranslationResult
  settings: UserSettings | null
  readOnly?: boolean
  variant?: 'full' | 'details'
  /** Si se provee, muestra un botón "Practicar" (requiere key). */
  onPractice?: () => void
}

const LANG_LABEL: Record<string, string> = { en: 'Inglés', es: 'Español' }

export default function TranslationCard({
  result,
  settings,
  readOnly,
  variant = 'full',
  onPractice,
}: Props) {
  const canEnrich = Boolean(settings?.provider && settings?.api_key)
  const [extra, setExtra] = useState<Record<number, Example[]>>({})
  const [busyIdx, setBusyIdx] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function moreExamples(idx: number, senseLabel: string, existing: string[]) {
    if (!settings) return
    setBusyIdx(idx)
    setErr(null)
    try {
      const ex = await generateMoreExamples(result.input, senseLabel, existing, settings)
      setExtra((prev) => ({ ...prev, [idx]: [...(prev[idx] ?? []), ...ex] }))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al generar ejemplos')
    } finally {
      setBusyIdx(null)
    }
  }

  const hasDetails =
    result.chunks.length > 0 ||
    result.senses.length > 0 ||
    result.synonyms.length > 0 ||
    Boolean(result.notes)

  return (
    <div className="card border border-base-300 bg-base-100">
      <div className="card-body gap-0 p-6">
        {variant === 'full' && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-wide opacity-50">
                  {LANG_LABEL[result.detectedLang]} → {LANG_LABEL[result.targetLang]}
                </p>
                <h2 className="mt-1 text-lg font-semibold">{result.input}</h2>
              </div>
              <div className="flex items-center gap-2">
                {result.difficulty && (
                  <span className="badge badge-neutral badge-sm">{result.difficulty}</span>
                )}
                {!result.enriched && <span className="badge badge-ghost badge-sm">básico</span>}
              </div>
            </div>
            <p className="mt-3 text-xl text-primary">{result.primaryTranslation}</p>
            {onPractice && canEnrich && (
              <button onClick={onPractice} className="btn btn-primary btn-sm mt-3 self-start">
                🎯 Practicar
              </button>
            )}
          </>
        )}

        {!result.enriched && !readOnly && (
          <div className={variant === 'full' ? 'mt-4' : ''}>
            <ApiKeyGate feature="Los sentidos, ejemplos y el desglose de idioms" />
          </div>
        )}

        {variant === 'details' && result.enriched && !hasDetails && (
          <p className="text-sm opacity-60">Sin detalles adicionales para esta entrada.</p>
        )}

        <ChunkBreakdown chunks={result.chunks} />

        {result.senses.length > 0 && (
          <div className="mt-5 space-y-5">
            <h3 className="text-sm font-semibold">Significados</h3>
            {result.senses.map((s, idx) => {
              const label = `${s.partOfSpeech}: ${s.meaningEs}`
              const baseEx = s.examples.map((e) => e.en)
              const shown = [...s.examples, ...(extra[idx] ?? [])]
              return (
                <div key={idx} className="rounded-lg border border-base-300 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase text-primary">
                      {s.partOfSpeech}
                    </span>
                    {s.register && <span className="badge badge-ghost badge-sm">{s.register}</span>}
                  </div>
                  <p className="mt-1 font-medium">{s.meaningEs}</p>
                  <p className="text-sm opacity-60">{s.definitionEn}</p>
                  <ExampleList examples={shown} />

                  {canEnrich && !readOnly && (
                    <button
                      onClick={() =>
                        moreExamples(idx, label, [
                          ...baseEx,
                          ...(extra[idx]?.map((e) => e.en) ?? []),
                        ])
                      }
                      disabled={busyIdx === idx}
                      className="btn btn-ghost btn-xs mt-3 text-primary"
                    >
                      {busyIdx === idx ? 'Generando…' : '+ Generar más ejemplos'}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {err && <p className="mt-2 text-sm text-error">{err}</p>}

        {result.synonyms.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-semibold">Sinónimos</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {result.synonyms.map((syn, i) => (
                <span key={i} className="badge badge-outline">
                  {syn}
                </span>
              ))}
            </div>
          </div>
        )}

        {result.notes && (
          <div className="mt-5 rounded-lg bg-base-200 p-3 text-sm">💡 {result.notes}</div>
        )}

        {settings?.unsplash_key && (
          <ImagesSection query={englishTerm(result)} unsplashKey={settings.unsplash_key} />
        )}
      </div>
    </div>
  )
}

/** Elige el término en inglés para buscar imágenes. */
function englishTerm(result: TranslationResult): string {
  return result.detectedLang === 'en' ? result.input : result.primaryTranslation
}
