import type { Example } from '../types'

export default function ExampleList({ examples }: { examples: Example[] }) {
  if (!examples.length) return null
  return (
    <ul className="mt-2 space-y-2">
      {examples.map((ex, i) => (
        <li key={i} className="border-l-2 border-primary/40 pl-3">
          <p className="text-sm">{ex.en}</p>
          <p className="text-sm italic opacity-60">{ex.es}</p>
        </li>
      ))}
    </ul>
  )
}
