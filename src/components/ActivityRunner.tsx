import { useEffect, useRef, useState } from 'react'
import { generateActivities, evaluateSentence } from '../ai/activities'
import { saveActivity, setActivityStatus, recordAttempt } from '../lib/activities'
import { normalizeText } from '../lib/text'
import type { ActivityRecord, ActivitySet, SearchRecord, UserSettings } from '../types'

interface Props {
  /** Traducción sobre la que generar la práctica (flujo "nueva práctica"). */
  record?: SearchRecord
  /** Actividad ya guardada a retomar/revisar (flujo "continuar desde Actividades") — si se pasa, no se regenera con IA. */
  existingActivity?: ActivityRecord
  /** Título alternativo cuando no hay `record` (p.ej. la búsqueda original ya no existe). */
  title?: string
  settings: UserSettings
  onClose: () => void
}

export default function ActivityRunner({ record, existingActivity, title, settings, onClose }: Props) {
  const [set, setSet] = useState<ActivitySet | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const activityId = useRef<string | null>(existingActivity?.id ?? null)

  // Respuestas y estado por ejercicio
  const [answers, setAnswers] = useState<Record<number, string | number>>({})
  const [checked, setChecked] = useState<Record<number, boolean>>({})
  const [feedback, setFeedback] = useState<Record<number, string>>({})
  const [evaluating, setEvaluating] = useState<number | null>(null)

  useEffect(() => {
    if (existingActivity) {
      setSet(existingActivity.payload)
      setLoading(false)
      return
    }
    if (!record) {
      setError('Falta la traducción para generar la práctica.')
      setLoading(false)
      return
    }
    let active = true
    generateActivities(record.result, settings, record.id)
      .then(async (s) => {
        if (!active) return
        setSet(s)
        activityId.current = await saveActivity(settings.user_id, record.id, s, 'in_progress')
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Error al generar'))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record?.id, existingActivity?.id])

  const exercises = set?.exercises ?? []
  const gradable = exercises.filter((e) => e.type !== 'open')
  const correctCount = exercises.reduce((acc, e, i) => {
    if (!checked[i]) return acc
    if (e.type === 'mcq') return acc + (answers[i] === e.answerIndex ? 1 : 0)
    if (e.type === 'fill') return acc + (normalizeText(String(answers[i] ?? '')) === normalizeText(e.answer) ? 1 : 0)
    return acc
  }, 0)

  function finishAndClose() {
    if (activityId.current) {
      setActivityStatus(activityId.current, 'done').catch(() => {})
      if (gradable.length > 0) {
        recordAttempt(activityId.current, settings.user_id, correctCount, gradable.length).catch(() => {})
      }
    }
    onClose()
  }

  const headerTitle = record?.input ?? title ?? 'Actividad'

  async function evaluate(idx: number, prompt: string) {
    const sentence = String(answers[idx] ?? '').trim()
    if (!sentence) return
    setEvaluating(idx)
    try {
      const fb = await evaluateSentence(headerTitle, prompt, sentence, settings)
      setFeedback((f) => ({ ...f, [idx]: fb }))
    } catch (e) {
      setFeedback((f) => ({ ...f, [idx]: `Error: ${e instanceof Error ? e.message : e}` }))
    } finally {
      setEvaluating(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="card my-6 w-full max-w-2xl border border-base-300 bg-base-100 shadow-2xl">
        <div className="card-body">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Práctica</h2>
              <p className="text-sm opacity-60">
                sobre: <span className="font-medium">{headerTitle}</span>
              </p>
            </div>
            <button onClick={finishAndClose} className="btn btn-ghost btn-sm btn-circle">
              ✕
            </button>
          </div>

          {loading && <p className="mt-4 opacity-60">Generando ejercicios…</p>}
          {error && (
            <div className="alert alert-error mt-4 text-sm">
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && (
            <>
              {gradable.length > 0 && (
                <p className="mt-2 text-sm opacity-70">
                  Aciertos: {correctCount}/{gradable.length}
                </p>
              )}

              <div className="mt-3 space-y-5">
                {exercises.map((ex, i) => (
                  <div key={i} className="rounded-lg border border-base-300 p-4">
                    {ex.type === 'mcq' && (
                      <>
                        <p className="font-medium">
                          {i + 1}. {ex.question}
                        </p>
                        <div className="mt-2 space-y-1.5">
                          {ex.options.map((opt, oi) => {
                            const isSel = answers[i] === oi
                            const isAns = checked[i] && oi === ex.answerIndex
                            const isWrong = checked[i] && isSel && oi !== ex.answerIndex
                            return (
                              <label
                                key={oi}
                                className={`flex cursor-pointer items-center gap-2 rounded-md border p-2 text-sm ${
                                  isAns
                                    ? 'border-success bg-success/10'
                                    : isWrong
                                      ? 'border-error bg-error/10'
                                      : isSel
                                        ? 'border-primary'
                                        : 'border-base-300'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q${i}`}
                                  className="radio radio-sm"
                                  checked={isSel}
                                  disabled={checked[i]}
                                  onChange={() => setAnswers((a) => ({ ...a, [i]: oi }))}
                                />
                                {opt}
                              </label>
                            )
                          })}
                        </div>
                        {checked[i] && ex.explanation && (
                          <p className="mt-2 text-xs opacity-70">💡 {ex.explanation}</p>
                        )}
                        {!checked[i] && (
                          <button
                            onClick={() => setChecked((c) => ({ ...c, [i]: true }))}
                            disabled={answers[i] === undefined}
                            className="btn btn-outline btn-xs mt-2"
                          >
                            Comprobar
                          </button>
                        )}
                      </>
                    )}

                    {ex.type === 'fill' && (
                      <>
                        <p className="font-medium">{i + 1}. Completa el hueco</p>
                        <p className="mt-1 text-sm">{ex.prompt}</p>
                        <input
                          value={String(answers[i] ?? '')}
                          onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))}
                          disabled={checked[i]}
                          placeholder="Tu respuesta…"
                          className="input input-bordered input-sm mt-2 w-full"
                        />
                        {ex.hint && !checked[i] && (
                          <p className="mt-1 text-xs opacity-60">Pista: {ex.hint}</p>
                        )}
                        {checked[i] ? (
                          <p
                            className={`mt-2 text-sm ${
                              normalizeText(String(answers[i] ?? '')) === normalizeText(ex.answer)
                                ? 'text-success'
                                : 'text-error'
                            }`}
                          >
                            {normalizeText(String(answers[i] ?? '')) === normalizeText(ex.answer)
                              ? '¡Correcto!'
                              : `Respuesta: ${ex.answer}`}
                          </p>
                        ) : (
                          <button
                            onClick={() => setChecked((c) => ({ ...c, [i]: true }))}
                            disabled={!String(answers[i] ?? '').trim()}
                            className="btn btn-outline btn-xs mt-2"
                          >
                            Comprobar
                          </button>
                        )}
                      </>
                    )}

                    {ex.type === 'open' && (
                      <>
                        <p className="font-medium">
                          {i + 1}. {ex.prompt}
                        </p>
                        <textarea
                          value={String(answers[i] ?? '')}
                          onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))}
                          rows={2}
                          placeholder="Escribe tu oración…"
                          className="textarea textarea-bordered mt-2 w-full text-sm"
                        />
                        <button
                          onClick={() => evaluate(i, ex.prompt)}
                          disabled={evaluating === i || !String(answers[i] ?? '').trim()}
                          className="btn btn-outline btn-xs mt-2"
                        >
                          {evaluating === i ? 'Evaluando…' : 'Evaluar con IA'}
                        </button>
                        {feedback[i] && (
                          <p className="mt-2 whitespace-pre-wrap rounded-md bg-base-200 p-2 text-sm">
                            {feedback[i]}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-5 flex justify-end">
                <button onClick={finishAndClose} className="btn btn-primary btn-sm">
                  Terminar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
