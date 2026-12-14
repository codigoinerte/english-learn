import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useSettings } from '../hooks/useSettings'
import { useTranslation, type Direction } from '../translation/TranslationContext'
import { translate } from '../ai/translate'
import { saveSearch } from '../lib/searches'
import { saveLocalSearch } from '../lib/localHistory'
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

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Divide `text` en segmentos, marcando los que coinciden con alguno de los chunks. */
function splitByChunks(text: string, chunkTexts: string[]): { text: string; hl: boolean }[] {
  const terms = chunkTexts.map((t) => t.trim()).filter(Boolean)
  if (!terms.length) return [{ text, hl: false }]
  const re = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi')
  return text.split(re).map((part) => ({
    text: part,
    hl: terms.some((t) => t.toLowerCase() === part.toLowerCase()),
  }))
}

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
      } else {
        saveLocalSearch(res)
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

      {!user ? (
        <div className="alert mt-3 py-2 text-sm">
          <span>
            Modo invitado — probá el traductor básico gratis. Creá una cuenta y configurá tu API de IA
            en{' '}
            <Link to="/login" className="link link-secondary font-semibold">
              Ajustes
            </Link>{' '}
            para desbloquear historial completo, chat y ejercicios de práctica.
          </span>
        </div>
      ) : (
        !loadingSettings &&
        !canEnrich && (
          <div className="alert mt-3 py-2 text-sm">
            <span>
              Modo básico (traductor gratuito). Conecta tu API key en{' '}
              <Link to="/settings" className="link link-secondary font-semibold">
                Ajustes
              </Link>{' '}
              para desbloquear significados, ejemplos y desglose de idioms.
            </span>
          </div>
        )
      )}

      {/* Barra de idiomas */}
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-t-3xl border border-b-0 border-base-300 bg-base-100 px-4 py-3">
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
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-b-3xl border border-base-300 bg-base-300 md:grid-cols-2">
        <div className="flex flex-col bg-base-100 p-5">
          <p className="font-serif text-sm italic text-secondary">Traducir</p>

          <div className="relative mt-2 flex-1 rounded-lg focus-within:ring-2 focus-within:ring-secondary/50">
            {/* Overlay con el resaltado tipo "marcador" sobre los chunks detectados */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 whitespace-pre-wrap break-words font-serif text-2xl leading-relaxed"
            >
              {result?.enriched && result.input === input && result.chunks.length > 0
                ? splitByChunks(input, result.chunks.map((c) => c.text)).map((seg, i) =>
                    seg.hl ? (
                      <mark key={i} className="chunk-mark">
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    ),
                  )
                : null}
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe una palabra, frase u oración… (ej. to tide me over)"
              rows={5}
              className={`textarea relative z-10 w-full resize-none border-0 bg-transparent p-0 font-serif text-2xl leading-relaxed focus:outline-none ${
                result?.enriched && result.input === input && result.chunks.length > 0
                  ? 'text-transparent caret-base-content placeholder:text-base-content/40'
                  : ''
              }`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) doTranslate()
              }}
            />
          </div>

          <div className="mt-3 flex items-center justify-end sm:justify-between">
            <span className="hidden text-xs opacity-50 sm:inline">Ctrl/⌘ + Enter</span>
            <button
              onClick={doTranslate}
              disabled={busy || !input.trim()}
              className="btn btn-outline btn-sm gap-2 rounded-full"
            >
              {busy ? 'Traduciendo…' : 'Traducir'}
              {!busy && <span aria-hidden="true">→</span>}
            </button>
          </div>
        </div>

        <div className="min-h-[8rem] bg-base-200 p-5">
          {result ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="font-serif text-2xl italic text-secondary">
                  {result.primaryTranslation}
                </p>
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
                  className="link link-secondary mt-2 inline-block text-sm"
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

      {result && result.enriched && (
        <div className="mt-6">
          <TranslationCard result={result} settings={settings} variant="details" />
        </div>
      )}

      {/* Botón flotante de chat */}
      {canEnrich && (
        <button
          onClick={() => setChatOpen(true)}
          className="btn btn-secondary btn-circle fixed bottom-5 right-5 z-30 shadow-lg"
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
