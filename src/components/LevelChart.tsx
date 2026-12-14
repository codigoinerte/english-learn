import { useState } from 'react'

export interface LevelPoint {
  /** Fecha del día (para mostrar en eje X / tooltip). */
  day: string
  /** Nivel promedio del día, en escala 0-6 (A1=1 ... C2=6; 0 = sin aciertos ese día). */
  value: number
}

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

const WIDTH = 640
const HEIGHT = 220
const PAD_L = 34
const PAD_R = 12
const PAD_T = 12
const PAD_B = 22
const PLOT_W = WIDTH - PAD_L - PAD_R
const PLOT_H = HEIGHT - PAD_T - PAD_B
const MAX_VAL = 6.4

function xFor(i: number, n: number): number {
  return n <= 1 ? PAD_L + PLOT_W / 2 : PAD_L + (i / (n - 1)) * PLOT_W
}

function yFor(v: number): number {
  return PAD_T + PLOT_H - (Math.max(0, Math.min(v, MAX_VAL)) / MAX_VAL) * PLOT_H
}

function levelLabel(v: number): string {
  const idx = Math.max(0, Math.min(5, Math.round(v) - 1))
  return `${LEVELS[idx]} (${v.toFixed(1)})`
}

/**
 * Line chart liviano (SVG a mano, sin librería): eje Y = niveles CEFR (A1-C2),
 * eje X = días con práctica. Una sola serie, sin leyenda (el título ya la nombra).
 */
export default function LevelChart({ points }: { points: LevelPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)

  if (points.length < 2) return null

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xFor(i, points.length)},${yFor(p.value)}`).join(' ')
  const last = points[points.length - 1]

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const relX = ((e.clientX - rect.left) / rect.width) * WIDTH
    let nearest = 0
    let bestDist = Infinity
    points.forEach((_, i) => {
      const d = Math.abs(xFor(i, points.length) - relX)
      if (d < bestDist) {
        bestDist = d
        nearest = i
      }
    })
    setHover(nearest)
  }

  const hp = hover !== null ? points[hover] : null

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label="Nivel practicado por día"
      >
        {LEVELS.map((lvl, li) => {
          const gy = yFor(li + 1)
          return (
            <g key={lvl}>
              <line x1={PAD_L} x2={WIDTH - PAD_R} y1={gy} y2={gy} className="stroke-base-content/15" strokeWidth={1} />
              <text x={PAD_L - 8} y={gy} textAnchor="end" dominantBaseline="middle" className="fill-base-content/60" fontSize={11}>
                {lvl}
              </text>
            </g>
          )
        })}

        <text x={PAD_L} y={HEIGHT - 4} textAnchor="start" className="fill-base-content/50" fontSize={10}>
          {new Date(points[0].day).toLocaleDateString()}
        </text>
        <text x={WIDTH - PAD_R} y={HEIGHT - 4} textAnchor="end" className="fill-base-content/50" fontSize={10}>
          {new Date(last.day).toLocaleDateString()}
        </text>

        {hover !== null && (
          <line
            x1={xFor(hover, points.length)}
            x2={xFor(hover, points.length)}
            y1={PAD_T}
            y2={PAD_T + PLOT_H}
            className="stroke-base-content/30"
            strokeWidth={1}
          />
        )}

        <path d={pathD} fill="none" className="stroke-primary" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

        {hover !== null && (
          <circle cx={xFor(hover, points.length)} cy={yFor(points[hover].value)} r={5} className="fill-primary stroke-base-100" strokeWidth={2} />
        )}
        <circle cx={xFor(points.length - 1, points.length)} cy={yFor(last.value)} r={5} className="fill-primary stroke-base-100" strokeWidth={2} />
        <text
          x={xFor(points.length - 1, points.length)}
          y={yFor(last.value) - 10}
          textAnchor="end"
          className="fill-base-content font-medium"
          fontSize={11}
        >
          {levelLabel(last.value)}
        </text>
      </svg>

      {hp && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md border border-base-300 bg-base-100 px-2 py-1 text-xs shadow"
          style={{
            left: `${(xFor(hover!, points.length) / WIDTH) * 100}%`,
            top: `${(yFor(hp.value) / HEIGHT) * 100}%`,
          }}
        >
          <p className="font-medium">{new Date(hp.day).toLocaleDateString()}</p>
          <p className="opacity-70">{levelLabel(hp.value)}</p>
        </div>
      )}
    </div>
  )
}
