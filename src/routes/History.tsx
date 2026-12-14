import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useSettings } from '../hooks/useSettings'
import { listSearches, deleteSearch } from '../lib/searches'
import { hasAiKey } from '../lib/settings'
import TranslationCard from '../components/TranslationCard'
import ActivityRunner from '../components/ActivityRunner'
import ApiKeyGate from '../components/ApiKeyGate'
import Spinner from '../components/Spinner'
import type { SearchRecord } from '../types'

export default function History() {
  const { user } = useAuth()
  const { settings } = useSettings()
  const [items, setItems] = useState<SearchRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<SearchRecord | null>(null)
  const [practice, setPractice] = useState<SearchRecord | null>(null)

  useEffect(() => {
    if (!user) return
    listSearches(user.id)
      .then(setItems)
      .catch((e) => {
        const raw = e instanceof Error ? e.message : String(e)
        const friendly = /schema cache|does not exist|relation .* does not/i.test(raw)
          ? 'La base de datos no está inicializada. Ejecuta el archivo supabase/schema.sql en el SQL Editor de tu proyecto Supabase.'
          : raw
        setError(friendly)
      })
      .finally(() => setLoading(false))
  }, [user])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((it) => it.input.toLowerCase().includes(q))
  }, [items, query])

  async function onDelete(id: string) {
    const prev = items
    setItems((list) => list.filter((it) => it.id !== id))
    if (selected?.id === id) setSelected(null)
    try {
      await deleteSearch(id)
    } catch {
      setItems(prev)
    }
  }

  if (loading) return <Spinner label="Cargando historial…" />
  if (error)
    return (
      <div>
        <h1 className="text-xl font-semibold">Historial</h1>
        <div className="alert alert-error mt-4 text-sm">
          <span>{error}</span>
        </div>
      </div>
    )

  return (
    <div>
      <h1 className="text-xl font-semibold">Historial</h1>

      {!hasAiKey(settings) && (
        <div className="mt-3">
          <ApiKeyGate feature="Practicar ejercicios desde el historial" />
        </div>
      )}

      {selected ? (
        <div className="mt-4">
          <button onClick={() => setSelected(null)} className="btn btn-ghost btn-sm mb-3 text-secondary">
            ← Volver al historial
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
      ) : (
        <>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en el historial…"
            className="input input-bordered mt-4 w-full"
          />

          {filtered.length === 0 ? (
            <p className="mt-6 text-sm opacity-60">
              {items.length === 0
                ? 'Aún no has guardado búsquedas. Traduce algo para empezar.'
                : 'Sin resultados para tu búsqueda.'}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-base-300 rounded-box border border-base-300 bg-base-100">
              {filtered.map((it) => (
                <li key={it.id} className="flex items-center gap-3 px-4 py-3">
                  <button onClick={() => setSelected(it)} className="min-w-0 flex-1 text-left">
                    <p className="truncate font-medium">{it.input}</p>
                    <p className="truncate text-sm opacity-60">{it.result.primaryTranslation}</p>
                  </button>
                  <div className="flex flex-none items-center gap-2">
                    {it.difficulty && (
                      <span className="badge badge-neutral badge-sm">{it.difficulty}</span>
                    )}
                    {!it.used_ai && <span className="badge badge-ghost badge-sm">básico</span>}
                    <button
                      onClick={() => onDelete(it.id)}
                      className="btn btn-ghost btn-xs btn-circle text-error"
                      title="Borrar"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
