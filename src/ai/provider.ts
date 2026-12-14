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
  // gemini-2.5-* se sacó de la lista: Google los está devolviendo como 404 "no
  // longer available to new users" en cuentas/keys nuevas (confirmado en esta
  // app). Ningún modelo de la familia 3.x permite apagar el "thinking" del todo
  // (solo bajarlo a thinkingLevel: "low"), así que ese costo de tokens es
  // inevitable hoy — se compensa con un maxOutputTokens generoso (ver provider.ts).
  gemini: [
    { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (recomendado, probado)' },
    { id: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash (el más nuevo)' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (más barato/rápido)' },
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
  /** Override de temperatura para esta llamada (default por wire protocol si se omite). */
  temperature?: number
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
  // La key va en el header x-goog-api-key (método recomendado por Google), no en
  // ?key= por query string: las keys nuevas con prefijo "AQ." (formato "Auth key")
  // fallan con ACCESS_TOKEN_TYPE_UNSUPPORTED contra el query param en algunas cuentas.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    o.model,
  )}:generateContent`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': o.apiKey },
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
        // Los modelos con "thinking" (2.5 y 3.x) pueden gastar todo maxOutputTokens
        // pensando y devolver contenido vacío (finishReason MAX_TOKENS). Los 2.5
        // soportan apagarlo del todo (thinkingBudget: 0); los 3.x no lo permiten,
        // así que se pide el nivel mínimo (thinkingLevel: "low") para dejar
        // presupuesto real para la respuesta visible.
        thinkingConfig: o.model.startsWith('gemini-2.5')
          ? { thinkingBudget: 0 }
          : { thinkingLevel: 'low' },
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
        o.temperature ?? 0.3,
      )
    }
    case 'anthropic': {
      const sys = json
        ? `${o.system}\n\nResponde ÚNICAMENTE con JSON válido, sin texto adicional ni bloques de código.`
        : o.system
      return anthropicChat(o, sys, [{ role: 'user', content: o.user }], o.temperature ?? 0.3)
    }
    case 'gemini':
      return geminiChat(o, o.system, [{ role: 'user', content: o.user }], json, o.temperature ?? 0.3)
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
    // Gemini 3.x reserva un presupuesto de "thinking" que sale del mismo maxOutputTokens
    // aunque se pida thinkingLevel "low" (no se puede apagar del todo) — con un budget
    // chico (ej. 20) el thinking solo ya lo agota y nunca llega a emitir el texto visible
    // (finishReason MAX_TOKENS con content vacío). 200 deja margen real para ambos.
    maxTokens: 200,
  })
  if (!reply.trim()) throw new Error('Respuesta vacía del proveedor.')
}
