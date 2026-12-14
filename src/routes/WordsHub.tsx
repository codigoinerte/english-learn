import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useSettings } from '../hooks/useSettings'
import { listSearches, updateDifficulty } from '../lib/searches'
import { classifyDifficulty } from '../ai/classify'
import {
  bucketByDifficulty,
  pickFeatured,
  GROUP_LABEL,
  GROUP_ORDER,
  type DiffGroup,
} from '../lib/words'
import TranslationCard from '../components/TranslationCard'
import ActivityRunner from '../components/ActivityRunner'
import ApiKeyGate from '../components/ApiKeyGate'
import Spinner from '../components/Spinner'
import type { SearchRecord } from '../types'

function friendlyError(raw: string): string {
  return /schema cache|does not exist|relation .* does not/i.test(raw)
    ? 'La base de datos no está inicializada. Ejecuta supabase/schema.sql en tu proyecto Supabase.'
    : raw
}

function FeaturedCard({
  title,
  record,
  onOpen,
  accent,
}: {
  title: string
  record: SearchRecord | null
  onOpen: (r: SearchRecord) => void
  accent?: boolean
}) {
  return (
    <div className={`card rounded-3xl ${accent ? 'bg-primary text-primary-content' : 'bg-neutral text-neutral-content'}`}>
      <div className="card-body gap-1 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{title}</p>
        {record ? (
          <>
            <div className="flex items-center gap-2">
              <h3 className="font-serif text-lg font-semibold">{record.input}</h3>
              {record.difficulty && (
                <span className="badge badge-ghost badge-sm">{record.difficulty}</span>
              )}
              {record.hit_count > 1 && (
                <span className="badge badge-ghost badge-sm">×{record.hit_count}</span>
              )}
            </div>
            <p className="text-sm italic opacity-90">{record.result.primaryTranslation}</p>
            <button onClick={() => onOpen(record)} className="link mt-1 self-start text-sm">
              Ver detalle
            </button>
          </>
        ) : (
          <p className="text-sm opacity-70">Aún no hay suficientes búsquedas en este período.</p>
        )}
      </div>
    </div>
  )
}

export default function WordsHub() {
  const { user } = useAuth()
  const { settings } = useSettings()
  const [items, setItems] = useState<SearchRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<SearchRecord | null>(null)
  const [practice, setPractice] = useState<SearchRecord | null>(null)
  const [classifying, setClassifying] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const canEnrich = Boolean(settings?.provider && settings?.api_key)

  useEffect(() => {
    if (!user) return
    listSearches(user.id)
      .then(setItems)
      .catch((e) => setError(friendlyError(e instanceof Error ? e.message : String(e))))
      .finally(() => setLoading(false))
  }, [user])

  const week = useMemo(() => pickFeatured(items, 7), [items])
  const month = useMemo(() => pickFeatured(items, 30), [items])
  const buckets = useMemo(() => bucketByDifficulty(items), [items])

  async function classify() {
    if (!settings) return
    const pending = buckets.sinClasificar.slice(0, 40)
    if (pending.length === 0) return
    setClassifying(true)
    setMsg(null)
    try {
      const map = await classifyDifficulty(
        pending.map((r) => r.input),
        settings,
      )
      // Actualiza en BD y en memoria.
      const updated = { ...map }
      await Promise.all(
        pending
          .filter((r) => updated[r.input])
          .map((r) => updateDifficulty(r.id, updated[r.input]).catch(() => {})),
      )
      setItems((list) =>
        list.map((r) => (updated[r.input] ? { ...r, difficulty: updated[r.input] } : r)),
      )
      setMsg(`Clasificadas ${Object.keys(updated).length} entradas.`)
    } catch (e) {
      setMsg(`Error al clasificar: ${e instanceof Error ? e.message : e}`)
    } finally {
      setClassifying(false)
    }
  }

  if (loading) return <Spinner />
  if (error)
    return (
      <div>
        <h1 className="text-xl font-semibold">Palabras</h1>
        <div className="alert alert-error mt-4 text-sm">
          <span>{error}</span>
        </div>
      </div>
    )

  if (selected)
    return (
      <div>
        <button onClick={() => setSelected(null)} className="btn btn-ghost btn-sm mb-3 text-secondary">
          ← Volver a Palabras
        </button>
        <TranslationCard
          result={selected.result}
          settings={settings}
          readOnly
          onPractice={() => setPractice(selected)}
        />
        {practice && settings && (
          <ActivityRunner record={practice} settings={settings} onClose={() => setPractice(null)} />
        )}
      </div>
    )

  if (items.length === 0)
    return (
      <div>
        <h1 className="text-xl font-semibold">Palabras</h1>
        <p className="mt-4 text-sm opacity-60">
          Aún no tienes búsquedas. Traduce palabras y frases para verlas organizadas aquí.
        </p>
      </div>
    )

  return (
    <div>
      <h1 className="text-xl font-semibold">Palabras</h1>
      <p className="mt-1 text-sm opacity-60">
        Destacados de tu historial y tu vocabulario agrupado por dificultad.
      </p>

      {/* Destacados */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FeaturedCard title="Palabra de la semana" record={week} onOpen={setSelected} accent />
        <FeaturedCard title="Palabra del mes" record={month} onOpen={setSelected} />
      </div>

      {/* Clasificación IA */}
      {buckets.sinClasificar.length > 0 && (
        <div className="mt-5">
          {canEnrich ? (
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={classify} disabled={classifying} className="btn btn-primary btn-sm">
                {classifying
                  ? 'Clasificando…'
                  : `Clasificar dificultad con IA (${buckets.sinClasificar.length})`}
              </button>
              {msg && <span className="text-sm opacity-70">{msg}</span>}
            </div>
          ) : (
            <ApiKeyGate feature="Clasificar la dificultad de tus palabras" />
          )}
        </div>
      )}

      {/* Grupos por dificultad */}
      <div className="mt-6 space-y-6">
        {GROUP_ORDER.map((g: DiffGroup) => {
          const list = buckets[g]
          if (list.length === 0) return null
          return (
            <section key={g}>
              <h2 className="text-sm font-semibold">
                {GROUP_LABEL[g]} <span className="opacity-50">({list.length})</span>
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {list.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setSelected(r)}
                    className="btn btn-outline btn-sm normal-case"
                  >
                    {r.input}
                  </button>
                ))}
              </div>
            </section>
          )
        })}

        {buckets.sinClasificar.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold">
              Sin clasificar <span className="opacity-50">({buckets.sinClasificar.length})</span>
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {buckets.sinClasificar.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelected(r)}
                  className="btn btn-ghost btn-sm normal-case"
                >
                  {r.input}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
