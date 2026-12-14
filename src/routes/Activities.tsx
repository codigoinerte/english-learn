import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useSettings } from '../hooks/useSettings'
import {
  listActivities,
  deleteActivity,
  type ActivityAttempt,
  type ActivityWithSearch,
} from '../lib/activities'
import ActivityRunner from '../components/ActivityRunner'
import LevelChart, { type LevelPoint } from '../components/LevelChart'
import Spinner from '../components/Spinner'
import type { Difficulty } from '../types'

const ONE_DAY_MS = 24 * 60 * 60 * 1000
const LEVEL_ORDER: Difficulty[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

/**
 * Nivel promedio practicado por día (0-6, A1=1..C2=6), ponderado por precisión: cada
 * intento aporta (nivel_numérico × % de aciertos) al promedio del día en que se tomó.
 * Solo cuenta intentos de actividades cuya palabra ya tiene dificultad CEFR clasificada.
 */
function computeDailyLevels(items: ActivityWithSearch[]): LevelPoint[] {
  const byDay = new Map<string, number[]>()
  for (const it of items) {
    const difficulty = it.search?.difficulty
    if (!difficulty) continue
    const levelNum = LEVEL_ORDER.indexOf(difficulty) + 1
    for (const a of it.attempts) {
      if (a.total_count <= 0) continue
      const day = new Date(a.taken_at).toDateString()
      const contribution = levelNum * (a.correct_count / a.total_count)
      const arr = byDay.get(day) ?? []
      arr.push(contribution)
      byDay.set(day, arr)
    }
  }
  return [...byDay.entries()]
    .map(([day, values]) => ({ day, value: values.reduce((s, v) => s + v, 0) / values.length }))
    .sort((a, b) => +new Date(a.day) - +new Date(b.day))
}

/** Días consecutivos con al menos un intento, terminando hoy o ayer (si no, la racha está rota). */
function computeStreak(sortedDayStrings: string[]): number {
  if (sortedDayStrings.length === 0) return 0
  const today = new Date().setHours(0, 0, 0, 0)
  const first = new Date(sortedDayStrings[0]).setHours(0, 0, 0, 0)
  if (today - first > ONE_DAY_MS) return 0
  let streak = 1
  for (let i = 1; i < sortedDayStrings.length; i++) {
    const prev = new Date(sortedDayStrings[i - 1]).setHours(0, 0, 0, 0)
    const curr = new Date(sortedDayStrings[i]).setHours(0, 0, 0, 0)
    if (prev - curr === ONE_DAY_MS) streak++
    else break
  }
  return streak
}

function latestAttempt(attempts: ActivityAttempt[]): ActivityAttempt {
  return [...attempts].sort((a, b) => +new Date(b.taken_at) - +new Date(a.taken_at))[0]
}

const STATUS_LABEL: Record<ActivityWithSearch['status'], string> = {
  new: 'Nueva',
  in_progress: 'En progreso',
  done: 'Completada',
}

const STATUS_BADGE: Record<ActivityWithSearch['status'], string> = {
  new: 'badge-ghost',
  in_progress: 'badge-warning',
  done: 'badge-success',
}

function friendlyError(raw: string): string {
  return /schema cache|does not exist|relation .* does not/i.test(raw)
    ? 'La base de datos no está inicializada. Ejecuta supabase/schema.sql en tu proyecto Supabase.'
    : raw
}

export default function Activities() {
  const { user } = useAuth()
  const { settings } = useSettings()
  const [items, setItems] = useState<ActivityWithSearch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState<ActivityWithSearch | null>(null)

  useEffect(() => {
    if (!user) return
    listActivities(user.id)
      .then(setItems)
      .catch((e) => setError(friendlyError(e instanceof Error ? e.message : String(e))))
      .finally(() => setLoading(false))
  }, [user])

  async function onDelete(id: string) {
    const prev = items
    setItems((list) => list.filter((it) => it.id !== id))
    try {
      await deleteActivity(id)
    } catch {
      setItems(prev)
    }
  }

  if (loading) return <Spinner label="Cargando actividades…" />
  if (error)
    return (
      <div>
        <h1 className="text-xl font-semibold">Actividades</h1>
        <div className="alert alert-error mt-4 text-sm">
          <span>{error}</span>
        </div>
      </div>
    )

  const allAttempts = items.flatMap((it) => it.attempts)
  const totalAttempts = allAttempts.length
  const avgAccuracy = totalAttempts
    ? Math.round(
        (allAttempts.reduce((sum, a) => sum + (a.total_count ? a.correct_count / a.total_count : 0), 0) /
          totalAttempts) *
          100,
      )
    : null
  const attemptDays = [...new Set(allAttempts.map((a) => new Date(a.taken_at).toDateString()))].sort(
    (a, b) => +new Date(b) - +new Date(a),
  )
  const streak = computeStreak(attemptDays)
  const dailyLevels = computeDailyLevels(items)

  return (
    <div>
      <h1 className="text-xl font-semibold">Actividades</h1>
      <p className="mt-1 text-sm opacity-60">
        Tus prácticas guardadas. Retomá una para seguir donde quedaste o revisar tus respuestas.
      </p>

      {items.length > 0 && (
        <div className="stats stats-vertical mt-4 w-full border border-base-300 bg-base-100 sm:stats-horizontal">
          <div className="stat">
            <div className="stat-title">Actividades</div>
            <div className="stat-value text-2xl">{items.length}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Intentos</div>
            <div className="stat-value text-2xl">{totalAttempts}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Precisión</div>
            <div className="stat-value text-2xl">{avgAccuracy === null ? '—' : `${avgAccuracy}%`}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Racha</div>
            <div className="stat-value text-2xl">
              {streak}
              {streak > 0 ? ' 🔥' : ''}
            </div>
            <div className="stat-desc">
              {attemptDays[0] ? `última: ${new Date(attemptDays[0]).toLocaleDateString()}` : 'sin intentos aún'}
            </div>
          </div>
        </div>
      )}

      {dailyLevels.length >= 2 && (
        <div className="card mt-4 border border-base-300 bg-base-100">
          <div className="card-body p-4">
            <h2 className="text-sm font-medium opacity-70">Nivel practicado por día</h2>
            <LevelChart points={dailyLevels} />
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <p className="mt-6 text-sm opacity-60">
          Aún no generaste ninguna práctica. Abrí una traducción y tocá "Practicar" para empezar.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-base-300 rounded-box border border-base-300 bg-base-100">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-3 px-4 py-3">
              <button onClick={() => setActive(it)} className="min-w-0 flex-1 text-left">
                <p className="truncate font-medium">
                  {it.search?.input ?? <span className="italic opacity-60">(traducción eliminada)</span>}
                </p>
                <p className="truncate text-sm opacity-60">
                  {it.payload.exercises.length} ejercicio{it.payload.exercises.length === 1 ? '' : 's'} ·{' '}
                  {new Date(it.created_at).toLocaleDateString()}
                </p>
                {it.attempts.length > 0 &&
                  (() => {
                    const last = latestAttempt(it.attempts)
                    return (
                      <p className="truncate text-xs opacity-50">
                        {it.attempts.length} intento{it.attempts.length === 1 ? '' : 's'} · último:{' '}
                        {last.correct_count}/{last.total_count} · {new Date(last.taken_at).toLocaleDateString()}
                      </p>
                    )
                  })()}
              </button>
              <div className="flex flex-none items-center gap-2">
                <span className={`badge badge-sm ${STATUS_BADGE[it.status]}`}>
                  {STATUS_LABEL[it.status]}
                </span>
                <button
                  onClick={() => onDelete(it.id)}
                  className="btn btn-ghost btn-xs btn-circle text-error"
                  title="Borrar"
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {active && settings && (
        <ActivityRunner
          existingActivity={active}
          record={active.search ?? undefined}
          title={active.search?.input}
          settings={settings}
          onClose={() => setActive(null)}
        />
      )}
    </div>
  )
}
