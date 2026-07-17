import { useEffect, useRef, useState } from 'react'

export interface Option<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  value: T
  options: Option<T>[]
  onChange: (v: T) => void
  className?: string
  /** clases extra para el botón (ancho, tamaño…) */
  buttonClassName?: string
  disabled?: boolean
  size?: 'sm' | 'md'
}

/**
 * Dropdown controlado basado en daisyUI (reemplaza a <select>, que se ve mal
 * en temas oscuros). Cierra al elegir opción o al hacer click fuera.
 */
export default function Dropdown<T extends string>({
  value,
  options,
  onChange,
  className = '',
  buttonClassName = '',
  disabled,
  size = 'md',
}: Props<T>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const current = options.find((o) => o.value === value)
  const btnSize = size === 'sm' ? 'btn-sm' : ''

  return (
    <div ref={ref} className={`dropdown ${open ? 'dropdown-open' : ''} ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`btn btn-outline ${btnSize} justify-between gap-2 font-normal normal-case ${buttonClassName}`}
      >
        <span className="truncate">{current?.label ?? 'Seleccionar'}</span>
        <span className="text-xs opacity-60">▾</span>
      </button>
      {open && (
        <ul className="menu dropdown-content z-20 mt-1 max-h-72 w-full min-w-[12rem] flex-nowrap overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1 shadow-lg">
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                }}
                className={o.value === value ? 'active font-medium' : ''}
              >
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
