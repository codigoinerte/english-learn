import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { getSettings, saveSettings } from '../lib/settings'
import {
  MODELS,
  PROVIDER_LABELS,
  DEFAULT_BASE_URL,
  defaultModel,
  isFreeformModel,
  testConnection,
} from '../ai/provider'
import Dropdown from '../components/Dropdown'
import Spinner from '../components/Spinner'
import type { Provider } from '../types'

const PROVIDERS: Provider[] = ['openai', 'anthropic', 'gemini', 'openrouter', 'custom']

export default function Settings() {
  const { user } = useAuth()
  const [provider, setProvider] = useState<Provider>('openai')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState(defaultModel('openai'))
  const [baseUrl, setBaseUrl] = useState('')
  const [unsplashKey, setUnsplashKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    if (!user) return
    getSettings(user.id)
      .then((s) => {
        if (s?.provider) setProvider(s.provider)
        if (s?.api_key) setApiKey(s.api_key)
        if (s?.model) setModel(s.model)
        if (s?.base_url) setBaseUrl(s.base_url)
        if (s?.unsplash_key) setUnsplashKey(s.unsplash_key)
      })
      .catch((e) => setMsg({ kind: 'err', text: e.message }))
      .finally(() => setLoading(false))
  }, [user])

  function onProviderChange(p: Provider) {
    setProvider(p)
    setModel(defaultModel(p))
    setBaseUrl(DEFAULT_BASE_URL[p] ?? '')
  }

  function effectiveBaseUrl(): string | null {
    return provider === 'custom' ? baseUrl.trim() || null : null
  }

  async function onSave() {
    if (!user) return
    setSaving(true)
    setMsg(null)
    try {
      await saveSettings({
        userId: user.id,
        provider,
        apiKey: apiKey.trim() || null,
        model,
        baseUrl: effectiveBaseUrl(),
        unsplashKey: unsplashKey.trim() || null,
      })
      setMsg({ kind: 'ok', text: 'Configuración guardada.' })
    } catch (e) {
      setMsg({ kind: 'err', text: e instanceof Error ? e.message : 'Error al guardar' })
    } finally {
      setSaving(false)
    }
  }

  async function onTest() {
    setTesting(true)
    setMsg(null)
    try {
      await testConnection({
        provider,
        apiKey: apiKey.trim(),
        model,
        baseUrl: effectiveBaseUrl(),
      })
      setMsg({ kind: 'ok', text: 'Conexión correcta ✅' })
    } catch (e) {
      setMsg({ kind: 'err', text: `Falló la conexión: ${e instanceof Error ? e.message : e}` })
    } finally {
      setTesting(false)
    }
  }

  if (loading) return <Spinner label="Cargando ajustes…" />

  const freeform = isFreeformModel(provider)
  const modelOptions = MODELS[provider].map((m) => ({ value: m.id, label: m.label }))

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-xl font-semibold">Ajustes</h1>
      <p className="mt-1 text-sm opacity-60">
        Conecta tu propia API key para desbloquear la traducción enriquecida, los ejemplos y el chat.
        Sin key, seguirás teniendo un traductor básico gratuito.
      </p>

      <div className="card mt-6 border border-base-300 bg-base-100">
        <div className="card-body gap-5">
          <div>
            <span className="label-text">Proveedor</span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PROVIDERS.map((p) => (
                <button
                  key={p}
                  onClick={() => onProviderChange(p)}
                  className={`btn btn-sm ${provider === p ? 'btn-primary' : 'btn-outline'}`}
                >
                  {PROVIDER_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          {provider === 'custom' && (
            <label className="form-control w-full">
              <span className="label-text mb-1">URL base (OpenAI-compatible)</span>
              <input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://mi-servidor/v1"
                className="input input-bordered w-full font-mono text-sm"
                autoComplete="off"
              />
              <span className="mt-1 text-xs opacity-60">
                Debe exponer <span className="font-mono">/chat/completions</span> al estilo OpenAI.
              </span>
            </label>
          )}

          <label className="form-control w-full">
            <span className="label-text mb-1">Modelo</span>
            {freeform ? (
              <input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                list="model-suggestions"
                placeholder={
                  provider === 'openrouter' ? 'google/gemini-2.5-flash' : 'nombre-del-modelo'
                }
                className="input input-bordered w-full font-mono text-sm"
                autoComplete="off"
              />
            ) : (
              <Dropdown
                value={model}
                options={modelOptions}
                onChange={setModel}
                buttonClassName="w-full"
              />
            )}
            <datalist id="model-suggestions">
              {MODELS[provider].map((m) => (
                <option key={m.id} value={m.id} />
              ))}
            </datalist>
          </label>

          <label className="form-control w-full">
            <span className="label-text mb-1">API key</span>
            <div className="join w-full">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-… / tu key del proveedor"
                className="input input-bordered join-item w-full font-mono text-sm"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="btn btn-outline join-item"
                aria-label={showKey ? 'Ocultar key' : 'Mostrar key'}
              >
                {showKey ? '🙈' : '👁️'}
              </button>
            </div>
            <span className="mt-1 text-xs opacity-60">
              Se guarda en tu cuenta (protegida por RLS) para usarla desde cualquier dispositivo.
            </span>
          </label>

          <label className="form-control w-full">
            <span className="label-text mb-1">Unsplash Access Key (opcional)</span>
            <input
              type="password"
              value={unsplashKey}
              onChange={(e) => setUnsplashKey(e.target.value)}
              placeholder="Para imágenes relacionadas"
              className="input input-bordered w-full font-mono text-sm"
              autoComplete="off"
            />
            <span className="mt-1 text-xs opacity-60">
              Gratis en{' '}
              <a
                href="https://unsplash.com/developers"
                target="_blank"
                rel="noreferrer"
                className="link"
              >
                unsplash.com/developers
              </a>
              . Habilita fotos relacionadas en cada traducción.
            </span>
          </label>

          {msg && (
            <p className={`text-sm ${msg.kind === 'ok' ? 'text-success' : 'text-error'}`}>
              {msg.text}
            </p>
          )}

          <div className="flex gap-2">
            <button onClick={onSave} disabled={saving} className="btn btn-primary">
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
            <button
              onClick={onTest}
              disabled={testing || !apiKey.trim() || !model.trim()}
              className="btn btn-outline"
            >
              {testing ? 'Probando…' : 'Probar conexión'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
