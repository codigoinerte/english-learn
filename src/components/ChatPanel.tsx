import { useEffect, useRef, useState, type FormEvent } from 'react'
import { conversation, type ChatMessage } from '../ai/provider'
import ApiKeyGate from './ApiKeyGate'
import type { TranslationResult, UserSettings } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  settings: UserSettings | null
  /** Contexto: la traducción actual sobre la que preguntar. */
  context: TranslationResult | null
}

function systemPrompt(ctx: TranslationResult | null): string {
  const base = `Eres un tutor de inglés paciente y claro para un hispanohablante.
Explicas significados, matices, diferencias de uso, gramática, pronunciación, idioms, phrasal verbs
y contexto cultural del idioma inglés, con ejemplos. Responde en español salvo que se pida lo
contrario. Sé conciso pero completo.

LÍMITE DE ALCANCE (estricto): solo respondés temas de aprendizaje de inglés — vocabulario,
gramática, traducción, uso, pronunciación, cultura relacionada al idioma. Si te preguntan algo
fuera de eso (historia, ciencia, matemáticas, programación/algoritmos, trivia general, consejos
personales, noticias, u otro idioma que no sea inglés/español para aprender inglés), respondé en
1-2 líneas que ese tema no es parte de este tutor y redirigí amablemente hacia el inglés — no
respondas la pregunta fuera de tema, ni siquiera parcialmente ni "solo por esta vez". Ejemplos que
DEBEN rechazarse: "explicame la segunda guerra mundial", "cómo resuelvo este algoritmo",
"generame la secuencia de Fibonacci". Una excepción: si piden traducir/explicar una palabra o
frase que aparece en un tema así (ej. "¿qué significa 'warfare' en inglés?"), respondé eso — es
vocabulario, no el tema en sí.`
  if (!ctx) return base
  return `${base}

Contexto actual: el usuario está estudiando ${ctx.type === 'word' ? 'la palabra' : 'la frase'} "${ctx.input}" (traducción: "${ctx.primaryTranslation}"). Enfoca tus respuestas en ayudarle a entenderla y usarla.`
}

export default function ChatPanel({ open, onClose, settings, context }: Props) {
  const canChat = Boolean(settings?.provider && settings?.api_key)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  // Al cambiar la palabra de contexto, sugiere una pregunta inicial.
  useEffect(() => {
    if (context) setInput(`Explícame más sobre "${context.input}"`)
  }, [context?.input]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  // En pantallas grandes, empuja el contenido a la izquierda (sin overlay)
  // para que quede totalmente visible junto al panel.
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('chat-open', open)
    return () => root.classList.remove('chat-open')
  }, [open])

  // Cierra con Escape mientras el panel está abierto.
  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  async function send(e: FormEvent) {
    e.preventDefault()
    const content = input.trim()
    if (!content || !settings) return
    const next = [...messages, { role: 'user' as const, content }]
    setMessages(next)
    setInput('')
    setBusy(true)
    setError(null)
    try {
      const reply = await conversation({
        provider: settings.provider!,
        apiKey: settings.api_key!,
        model: settings.model ?? '',
        baseUrl: settings.base_url,
        system: systemPrompt(context),
        messages: next,
      })
      setMessages((m) => [...m, { role: 'assistant', content: reply }])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error en el chat')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {/* Panel deslizante derecho (sin overlay: el resto de la vista sigue visible) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-base-300 bg-base-100 shadow-2xl transition-transform duration-300 sm:w-[26rem] ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        role="dialog"
        aria-label="Chat con IA"
      >
        <header className="flex items-center justify-between border-b border-base-300 px-4 py-3">
          <div className="min-w-0">
            <h2 className="font-semibold">Chat IA</h2>
            {context && (
              <p className="truncate text-xs opacity-60">
                sobre: <span className="font-medium">{context.input}</span>
              </p>
            )}
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-sm btn-circle" aria-label="Cerrar">
            ✕
          </button>
        </header>

        {!canChat ? (
          <div className="p-4">
            <ApiKeyGate feature="El chat con IA" />
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 && (
                <p className="text-sm opacity-60">
                  Pregunta lo que quieras: significados, diferencias, gramática, uso…
                </p>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`chat ${m.role === 'user' ? 'chat-end' : 'chat-start'}`}
                >
                  <div
                    className={`chat-bubble text-sm ${
                      m.role === 'user' ? 'bg-secondary text-secondary-content' : ''
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </div>
                </div>
              ))}
              {busy && <p className="text-sm opacity-60">Escribiendo…</p>}
              <div ref={endRef} />
            </div>

            {error && <p className="px-4 pb-2 text-sm text-error">{error}</p>}

            <form onSubmit={send} className="flex gap-2 border-t border-base-300 p-3">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escribe tu pregunta…"
                className="input input-bordered input-sm flex-1"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="btn btn-primary btn-sm rounded-full"
              >
                Enviar
              </button>
            </form>
          </>
        )}
      </aside>
    </>
  )
}
