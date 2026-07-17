import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useSettings } from '../hooks/useSettings'
import { useTranslation, type Direction } from '../translation/TranslationContext'
import { translate } from '../ai/translate'
import { saveSearch } from '../lib/searches'
import { detectLang } from '../lib/lang'
import TranslationCard from '../components/TranslationCard'
import ChatPanel from '../components/ChatPanel'
import Dropdown from '../components/Dropdown'
import type { Lang } from '../types'

const LANG_LABEL: Record<Lang, string> = { en: 'Inglés', es: 'Español' }

const DIRECTION_OPTIONS: { value: Direction; label: string }[] = [
  { value: 'auto', label: 'Detectar idioma' },
  { value: 'en', label: 'Inglés' },
  { value: 'es', label: 'Español' },
]

export default function Translator() {
  const { user } = useAuth()
  const { settings, loading: loadingSettings } = useSettings()
  const { input, setInput, direction, setDirection, result, setResult, clear } = useTranslation()

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [chatOpen, setChatOpen] = useState(false)

  const canEnrich = Boolean(settings?.provider && settings?.api_key)

  const targetLabel = direction === 'auto' ? '—' : LANG_LABEL[direction === 'en' ? 'es' : 'en']

  function swap() {
    if (direction === 'auto') return
    setDirection(direction === 'en' ? 'es' : 'en')
  }

  async function doTranslate() {
    const text = input.trim()
    if (!text) return
    setBusy(true)
    setError(null)
    try {
      const source: Lang = direction === 'auto' ? detectLang(text) : direction
      const res = await translate(text, settings, { source })
      setResult(res)
      if (user) {
        saveSearch(user.id, res).catch((err) => console.warn('No se guardó en historial:', err))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al traducir')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Traducir</h1>
        {(input || result) && (
          <button onClick={clear} className="btn btn-ghost btn-sm text-error">
            Limpiar
          </button>
        )}
      </div>

      {!loadingSettings && !canEnrich && (
        <div className="alert mt-3 py-2 text-sm">
          <span>
            Modo básico (traductor gratuito). Conecta tu API key en{' '}
            <Link to="/settings" className="link link-primary font-semibold">
              Ajustes
            </Link>{' '}
            para desbloquear significados, ejemplos y desglose de idioms.
          </span>
        </div>
      )}

      {/* Barra de idiomas */}
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-t-box border border-b-0 border-base-300 bg-base-100 px-3 py-2">
        <Dropdown
          value={direction}
          options={DIRECTION_OPTIONS}
          onChange={setDirection}
          size="sm"
          buttonClassName="min-w-[10rem]"
        />
        <button
          onClick={swap}
          disabled={direction === 'auto'}
          title="Intercambiar idiomas"
          className="btn btn-ghost btn-sm btn-circle disabled:opacity-30"
        >
          ⇄
        </button>
        <span className="badge badge-outline">{targetLabel}</span>
      </div>

      {/* Paneles origen / traducción */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-b-box border border-base-300 bg-base-300 md:grid-cols-2">
        <div className="bg-base-100 p-4">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escribe una palabra, frase u oración… (ej. to tide me over)"
            rows={5}
            className="textarea w-full resize-none border-0 bg-transparent p-0 text-lg focus:outline-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) doTranslate()
            }}
          />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs opacity-50">Ctrl/⌘ + Enter</span>
            <button
              onClick={doTranslate}
              disabled={busy || !input.trim()}
              className="btn btn-primary btn-sm"
            >
              {busy ? 'Traduciendo…' : 'Traducir'}
            </button>
          </div>
        </div>

        <div className="min-h-[8rem] bg-base-200 p-4">
          {result ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="text-lg text-primary">{result.primaryTranslation}</p>
                <div className="flex shrink-0 items-center gap-1.5">
                  {result.difficulty && (
                    <span className="badge badge-neutral badge-sm">{result.difficulty}</span>
                  )}
                  {!result.enriched && <span className="badge badge-ghost badge-sm">básico</span>}
                </div>
              </div>
              <p className="mt-2 text-xs uppercase tracking-wide opacity-50">
                {LANG_LABEL[result.detectedLang]} → {LANG_LABEL[result.targetLang]}
              </p>
              {canEnrich && (
                <button
                  onClick={() => setChatOpen(true)}
                  className="link link-primary mt-2 inline-block text-sm"
                >
                  💬 Preguntar sobre esto en el chat
                </button>
              )}
            </>
          ) : (
            <p className="opacity-50">
              {busy ? 'Traduciendo…' : 'La traducción aparecerá aquí.'}
            </p>
          )}
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-error">{error}</p>}

      {result && (result.enriched || !canEnrich) && (
        <div className="mt-6">
          <TranslationCard result={result} settings={settings} variant="details" />
        </div>
      )}

      {/* Botón flotante de chat */}
      {canEnrich && (
        <button
          onClick={() => setChatOpen(true)}
          className="btn btn-primary btn-circle fixed bottom-5 right-5 z-30 shadow-lg"
          title="Abrir chat IA"
          aria-label="Abrir chat IA"
        >
          💬
        </button>
      )}

      <ChatPanel
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        settings={settings}
        context={result}
      />
    </div>
  )
}
