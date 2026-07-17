interface Props {
  title: string
  stage: string
}

/** Vista placeholder para etapas aún no implementadas. */
export default function Placeholder({ title, stage }: Props) {
  return (
    <div className="rounded-box border border-dashed border-base-300 bg-base-100 p-8 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm opacity-60">
        Pendiente de implementar en la etapa <span className="font-mono">{stage}</span>.
      </p>
    </div>
  )
}
