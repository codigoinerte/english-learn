interface Props {
  label?: string
  className?: string
}

/** Indicador de carga consistente en toda la app. */
export default function Spinner({ label = 'Cargando…', className = '' }: Props) {
  return (
    <div className={`flex items-center gap-2 text-sm opacity-70 ${className}`} role="status">
      <span className="loading loading-spinner loading-sm" />
      <span>{label}</span>
    </div>
  )
}
