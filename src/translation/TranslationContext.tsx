import { createContext, useContext, useState, type ReactNode } from 'react'
import type { TranslationResult } from '../types'

export type Direction = 'auto' | 'en' | 'es'

interface TranslationContextValue {
  input: string
  setInput: (v: string) => void
  direction: Direction
  setDirection: (d: Direction) => void
  result: TranslationResult | null
  setResult: (r: TranslationResult | null) => void
  clear: () => void
}

const Ctx = createContext<TranslationContextValue | undefined>(undefined)

/**
 * Mantiene el estado del traductor a nivel de app para que NO se pierda al
 * cambiar de vista. Solo se limpia manualmente (botón "Limpiar").
 */
export function TranslationProvider({ children }: { children: ReactNode }) {
  const [input, setInput] = useState('')
  const [direction, setDirection] = useState<Direction>('auto')
  const [result, setResult] = useState<TranslationResult | null>(null)

  function clear() {
    setInput('')
    setResult(null)
    setDirection('auto')
  }

  return (
    <Ctx.Provider
      value={{ input, setInput, direction, setDirection, result, setResult, clear }}
    >
      {children}
    </Ctx.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTranslation() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTranslation debe usarse dentro de <TranslationProvider>')
  return ctx
}
