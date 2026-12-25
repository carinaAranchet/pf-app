import { z } from 'zod'
import { volumeOf, type ExerciseLog, type PerformedSet, type SessionSummary } from './training'

/**
 * Cálculos de progreso. Los días son textos "AAAA-MM-DD" en la hora local del usuario: así dan lo
 * mismo en el celular que en el servidor.
 */
const DAY_MS = 24 * 60 * 60 * 1000
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`)

export const addDays = (day: string, n: number) =>
  new Date(toMs(day) + n * DAY_MS).toISOString().slice(0, 10)

/** Lunes de la semana de ese día. */
export const weekStart = (day: string) => addDays(day, -((new Date(toMs(day)).getUTCDay() + 6) % 7))

export interface WeekActivity {
  /** Lunes de la semana. */
  start: string
  /** Días distintos en los que entrenó. */
  days: number
  /** Cuenta para la adherencia: no es la semana en curso ni una inicial empezada por la mitad. */
  complete: boolean
}

/** Días entrenados por semana, desde la primera con actividad y hasta `count` semanas (RF-076). */
export function weeklyActivity(
  trainedDays: readonly string[],
  today: string,
  count: number,
): WeekActivity[] {
  const days = [...new Set(trainedDays)].filter((d) => d <= today).sort()
  const first = days[0]
  if (!first) return []
  const current = weekStart(today)
  const oldest = addDays(current, -7 * (count - 1))
  const weeks: WeekActivity[] = []
  for (
    let start = weekStart(first) > oldest ? weekStart(first) : oldest;
    start <= current;
    start = addDays(start, 7)
  ) {
    const end = addDays(start, 7)
    weeks.push({
      start,
      days: days.filter((d) => d >= start && d < end).length,
      complete: start !== current && first <= start,
    })
  }
  return weeks
}

/**
 * Porcentaje de la meta semanal cumplido. Entrenar de más una semana no compensa otra. Es null
 * mientras no haya una semana completa.
 */
export function adherence(weeks: readonly WeekActivity[], goal: number): number | null {
  const complete = weeks.filter((w) => w.complete)
  if (complete.length === 0 || goal <= 0) return null
  const done = complete.reduce((total, w) => total + Math.min(w.days, goal), 0)
  return Math.round((done / (goal * complete.length)) * 100)
}

/**
 * Próximo día de la rutina (RF-091): el que sigue al último que hizo, en orden y volviendo a
 * empezar. Si la rutina cambió de versión, los días se reconocen por el nombre.
 */
export function nextRoutineDay<D extends { id: string; name: string; items: readonly unknown[] }>(
  routine: { id: string; days: readonly D[] },
  sessions: readonly Pick<SessionSummary, 'routineId' | 'routineDayId' | 'dayName' | 'startedAt'>[],
): D | null {
  const { days } = routine
  const last = sessions
    .filter((s) => s.routineId === routine.id)
    .reduce<(typeof sessions)[number] | null>(
      (a, b) => (a && Date.parse(a.startedAt) >= Date.parse(b.startedAt) ? a : b),
      null,
    )
  let index = days.findIndex((d) => d.id === last?.routineDayId)
  if (index < 0) index = days.findIndex((d) => d.name === last?.dayName)
  for (let i = 1; i <= days.length; i++) {
    const day = days[(index + i) % days.length]!
    if (day.items.length > 0) return day
  }
  return null
}

export type LoadMetric = 'weight' | 'reps' | 'time'

export interface LoadPoint {
  date: string
  value: number
  /** Mejor serie de la sesión. */
  best: PerformedSet
  volumeKg: number
}

/**
 * Evolución de un ejercicio (RF-075): la mejor serie de cada sesión, de la más vieja a la más nueva.
 * Se mide por peso si alguna vez usó carga; si no, por repeticiones o por tiempo.
 */
export function loadTrend(logs: readonly ExerciseLog[]): {
  metric: LoadMetric
  points: LoadPoint[]
} {
  const all = logs.flatMap((l) => l.sets)
  const metric: LoadMetric = all.some((s) => s.weightKg)
    ? 'weight'
    : all.some((s) => s.reps !== null)
      ? 'reps'
      : 'time'
  const measure = (s: PerformedSet) =>
    metric === 'weight' ? s.weightKg : metric === 'reps' ? s.reps : s.durationSeconds
  const amount = (s: PerformedSet) => s.reps ?? s.durationSeconds ?? 0

  // Un ejercicio puede aparecer dos veces en la misma sesión: es un solo punto.
  const sessions = new Map<string, PerformedSet[]>()
  for (const log of logs) sessions.set(log.date, [...(sessions.get(log.date) ?? []), ...log.sets])

  const points: LoadPoint[] = []
  for (const [date, sets] of sessions) {
    // Una serie sin el dato (o con 0 repeticiones) no es un punto de la evolución.
    const [best] = sets
      .filter((s) => measure(s))
      .sort((a, b) => measure(b)! - measure(a)! || amount(b) - amount(a))
    if (best) points.push({ date, value: measure(best)!, best, volumeKg: volumeOf(sets) })
  }
  return { metric, points: points.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)) }
}

/** Ejercicio con al menos una serie registrada. */
export interface TrainedExercise {
  id: string
  name: string
  sessionCount: number
  lastDate: string
}

/** Medidas opcionales (RF-072), en el orden en que se muestran. */
export const MEASUREMENTS = [
  { key: 'weightKg', label: 'Peso', unit: 'kg', min: 30, max: 300 },
  { key: 'waistCm', label: 'Cintura', unit: 'cm', min: 30, max: 250 },
  { key: 'hipCm', label: 'Cadera', unit: 'cm', min: 30, max: 250 },
  { key: 'chestCm', label: 'Pecho', unit: 'cm', min: 30, max: 250 },
  { key: 'armCm', label: 'Brazo', unit: 'cm', min: 10, max: 100 },
  { key: 'thighCm', label: 'Muslo', unit: 'cm', min: 20, max: 150 },
] as const
export type MeasurementKey = (typeof MEASUREMENTS)[number]['key']

const [weight, waist, hip, chest, arm, thigh] = MEASUREMENTS
const measure = ({ min, max }: { min: number; max: number }) =>
  z.number().min(min).max(max).nullable()

/** PUT /v1/measurements/:date — reemplaza las medidas de ese día. */
export const saveMeasurementSchema = z
  .object({
    weightKg: measure(weight),
    waistCm: measure(waist),
    hipCm: measure(hip),
    chestCm: measure(chest),
    armCm: measure(arm),
    thighCm: measure(thigh),
  })
  .refine((m) => Object.values(m).some((v) => v !== null), 'Completá al menos una medida.')
export type SaveMeasurementInput = z.infer<typeof saveMeasurementSchema>

export interface Measurement extends SaveMeasurementInput {
  date: string
}
