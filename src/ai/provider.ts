import type { Provider } from '../types'

/** Base URL por defecto de cada proveedor OpenAI-compatible. */
export const DEFAULT_BASE_URL: Partial<Record<Provider, string>> = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
}

/** Modelos sugeridos por proveedor (el primero es el default recomendado). */
export const MODELS: Record<Provider, { id: string; label: string }[]> = {
  openai: [
    { id: 'gpt-4o-mini', label: 'GPT-4o mini (rápido y barato)' },
    { id: 'gpt-4o', label: 'GPT-4o (mejor calidad)' },
  ],
  anthropic: [
    { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku (rápido)' },
    { id: 'claude-3-5-sonnet-latest', label: 'Claude 3.5 Sonnet (mejor calidad)' },
  ],
  gemini: [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (rápido)' },
    { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite (más barato)' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (mejor calidad)' },
  ],
  openrouter: [
    { id: 'google/gemini-2.5-flash', label: 'google/gemini-2.5-flash' },
    { id: 'openai/gpt-4o-mini', label: 'openai/gpt-4o-mini' },
    { id: 'anthropic/claude-3.5-sonnet', label: 'anthropic/claude-3.5-sonnet' },
    { id: 'deepseek/deepseek-chat', label: 'deepseek/deepseek-chat' },
  ],
  custom: [],
}

export const PROVIDER_LABELS: Record<Provider, string> = {
  openai: 'OpenAI',
  anthropic: 'Claude (Anthropic)',
  gemini: 'Gemini (Google)',
  openrouter: 'OpenRouter',
  custom: 'Personalizado',
}

/** true si el modelo se escribe libremente (no hay lista fija). */
export function isFreeformModel(provider: Provider): boolean {
  return provider === 'openrouter' || provider === 'custom'
}

export function defaultModel(provider: Provider): string {
  return MODELS[provider][0]?.id ?? ''
}

/** Cómo se hace la request HTTP subyacente para cada proveedor. */
type Wire = 'openai' | 'anthropic' | 'gemini'

function wireFor(provider: Provider): Wire {
  if (provider === 'anthropic') return 'anthropic'
  if (provider === 'gemini') return 'gemini'
  // openai, openrouter y custom hablan el protocolo OpenAI Chat Completions.
  return 'openai'
}

/** Resuelve la base URL efectiva (usa la del usuario si es custom). */
function resolveBaseUrl(provider: Provider, baseUrl?: string | null): string {
  if (provider === 'custom') {
    if (!baseUrl) throw new Error('Para "Personalizado" debes indicar la URL base (ej. https://.../v1).')
    return baseUrl.replace(/\/+$/, '')
  }
  return (DEFAULT_BASE_URL[provider] ?? 'https://api.openai.com/v1').replace(/\/+$/, '')
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface BaseCall {
  provider: Provider
  apiKey: string
  model: string
  baseUrl?: string | null
  maxTokens?: number
}

export interface ChatOptions extends BaseCall {
  system: string
  user: string
  json?: boolean
}

async function readError(res: Response): Promise<string> {
  let detail = ''
  try {
    const body = await res.json()
    detail = body?.error?.message ?? body?.error ?? JSON.stringify(body)
  } catch {
    detail = await res.text().catch(() => '')
  }
  return `${res.status} ${res.statusText}${detail ? ` — ${detail}` : ''}`
}

// --- Protocolo OpenAI Chat Completions (OpenAI, OpenRouter, custom) -----------

async function openaiChat(
  o: BaseCall,
  messages: { role: string; content: string }[],
  json: boolean,
  temperature: number,
): Promise<string> {
  const base = resolveBaseUrl(o.provider, o.baseUrl)
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${o.apiKey}`,
      // Recomendado por OpenRouter (opcional pero útil para atribución).
      ...(o.provider === 'openrouter'
        ? { 'HTTP-Referer': 'https://english-learn.local', 'X-Title': 'English Learn' }
        : {}),
    },
    body: JSON.stringify({
      model: o.model,
      max_tokens: o.maxTokens ?? 1500,
      temperature,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages,
    }),
  })
  if (!res.ok) throw new Error(await readError(res))
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}

// --- Protocolo Anthropic -----------------------------------------------------

async function anthropicChat(
  o: BaseCall,
  system: string,
  messages: ChatMessage[],
  temperature: number,
): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': o.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: o.model,
      max_tokens: o.maxTokens ?? 1500,
      temperature,
      system,
      messages,
    }),
  })
  if (!res.ok) throw new Error(await readError(res))
  const data = await res.json()
  const parts = (data.content ?? []) as { text?: string }[]
  return parts.map((p) => p.text ?? '').join('')
}

// --- Protocolo Gemini --------------------------------------------------------

async function geminiChat(
  o: BaseCall,
  system: string,
  messages: ChatMessage[],
  json: boolean,
  temperature: number,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    o.model,
  )}:generateContent?key=${encodeURIComponent(o.apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      generationConfig: {
        temperature,
        maxOutputTokens: o.maxTokens ?? 1500,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  })
  if (!res.ok) throw new Error(await readError(res))
  const data = await res.json()
  const parts = (data.candidates?.[0]?.content?.parts ?? []) as { text?: string }[]
  return parts.map((p) => p.text ?? '').join('')
}

/** Llamada de un solo turno (system + user). Devuelve el texto de la respuesta. */
export async function chat(o: ChatOptions): Promise<string> {
  const json = o.json ?? false
  switch (wireFor(o.provider)) {
    case 'openai': {
      const sys = json
        ? `${o.system}\n\nResponde ÚNICAMENTE con JSON válido.`
        : o.system
      return openaiChat(
        o,
        [
          { role: 'system', content: sys },
          { role: 'user', content: o.user },
        ],
        json,
        0.3,
      )
    }
    case 'anthropic': {
      const sys = json
        ? `${o.system}\n\nResponde ÚNICAMENTE con JSON válido, sin texto adicional ni bloques de código.`
        : o.system
      return anthropicChat(o, sys, [{ role: 'user', content: o.user }], 0.3)
    }
    case 'gemini':
      return geminiChat(o, o.system, [{ role: 'user', content: o.user }], json, 0.3)
  }
}

export interface ConversationOptions extends BaseCall {
  system: string
  messages: ChatMessage[]
}

/** Conversación multi-turno (para el chat). */
export async function conversation(o: ConversationOptions): Promise<string> {
  switch (wireFor(o.provider)) {
    case 'openai':
      return openaiChat(
        { ...o, maxTokens: o.maxTokens ?? 1200 },
        [{ role: 'system', content: o.system }, ...o.messages],
        false,
        0.5,
      )
    case 'anthropic':
      return anthropicChat({ ...o, maxTokens: o.maxTokens ?? 1200 }, o.system, o.messages, 0.5)
    case 'gemini':
      return geminiChat({ ...o, maxTokens: o.maxTokens ?? 1200 }, o.system, o.messages, false, 0.5)
  }
}

/** Ping mínimo para "probar conexión" en Ajustes. */
export async function testConnection(o: BaseCall): Promise<void> {
  const reply = await chat({
    ...o,
    system: 'You are a connection test. Reply with the single word: OK.',
    user: 'ping',
    maxTokens: 5,
  })
  if (!reply.trim()) throw new Error('Respuesta vacía del proveedor.')
}
