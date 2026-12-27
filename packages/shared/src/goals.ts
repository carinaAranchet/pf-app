import { z } from 'zod'
import { addDays, MEASUREMENTS, weeklyActivity, type MeasurementKey } from './progress'

export const GOAL_CATEGORIES = [
  'fuerza',
  'resistencia',
  'movilidad',
  'composicion',
  'habito',
  'otro',
] as const
export type GoalCategory = (typeof GOAL_CATEGORIES)[number]
export const GOAL_CATEGORY_LABELS: Record<GoalCategory, string> = {
  fuerza: 'Fuerza',
  resistencia: 'Resistencia',
  movilidad: 'Movilidad',
  composicion: 'Peso y medidas',
  habito: 'Hábito',
  otro: 'Otro',
}

/** De dónde sale el avance. Solo `manual` y `habit` se anotan a mano (RF-066, RF-067, RF-071). */
export const GOAL_METRICS = [
  'habit',
  'exercise_weight',
  'sessions',
  'measurement',
  'manual',
] as const
export type GoalMetric = (typeof GOAL_METRICS)[number]

export const GOAL_STATUSES = ['active', 'paused', 'completed', 'cancelled'] as const
export type GoalStatus = (typeof GOAL_STATUSES)[number]
export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  active: 'En curso',
  paused: 'En pausa',
  completed: 'Cumplido',
  cancelled: 'Cancelado',
}

export const GOAL_LIMITS = { open: 20, milestones: 8, title: 80 } as const

const day = z.iso.date()
const amount = z.number().min(0).max(100_000)

export const goalInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Ponele un nombre.').max(GOAL_LIMITS.title),
    category: z.enum(GOAL_CATEGORIES),
    metric: z.enum(GOAL_METRICS),
    /** Solo en `manual`: km, minutos, vasos… */
    unit: z.string().trim().min(1).max(12).nullable(),
    exerciseId: z.uuid().nullable(),
    measurement: z.enum(MEASUREMENTS.map((m) => m.key)).nullable(),
    startValue: amount,
    /** En `habit`, las veces por semana. */
    targetValue: amount,
    startDate: day,
    targetDate: day.nullable(),
    /** Metas intermedias (RF-068). */
    milestones: z.array(amount).max(GOAL_LIMITS.milestones),
  })
  .superRefine((g, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })
    const { startValue: start, targetValue: target } = g
    if (g.targetDate && g.targetDate <= g.startDate) {
      fail('targetDate', 'Tiene que ser posterior al inicio.')
    }
    if ((g.metric === 'manual') !== (g.unit !== null)) fail('unit', 'Indicá en qué se mide.')
    if ((g.metric === 'exercise_weight') !== (g.exerciseId !== null)) {
      fail('exerciseId', 'Elegí un ejercicio.')
    }
    if ((g.metric === 'measurement') !== (g.measurement !== null)) {
      fail('measurement', 'Elegí una medida.')
    }

    if (g.metric === 'habit') {
      if (!Number.isInteger(target) || target < 1 || target > 7) {
        fail('targetValue', 'Entre 1 y 7 días por semana.')
      }
      if (start !== 0) fail('startValue', 'Un hábito empieza de cero.')
      if (g.milestones.length) fail('milestones', 'Los hábitos no tienen metas intermedias.')
      return
    }
    if (g.metric === 'sessions') {
      if (!Number.isInteger(target) || target < 1) fail('targetValue', 'Al menos 1 entrenamiento.')
      if (start !== 0) fail('startValue', 'Se cuenta desde cero.')
    }
    if (g.metric === 'exercise_weight' && target <= start) {
      fail('targetValue', 'Tiene que ser más que el peso inicial.')
    }
    const measure = MEASUREMENTS.find((m) => m.key === g.measurement)
    if (measure) {
      const outside = (v: number) => v < measure.min || v > measure.max
      const range = `Entre ${measure.min} y ${measure.max} ${measure.unit}.`
      if (outside(start)) fail('startValue', range)
      if (outside(target)) fail('targetValue', range)
    }
    if (target === start) fail('targetValue', 'La meta tiene que ser distinta del inicio.')
    const [low, high] = start < target ? [start, target] : [target, start]
    if (g.milestones.some((m) => m <= low || m >= high)) {
      fail('milestones', 'Las metas intermedias van entre el inicio y la meta.')
    }
    if (new Set(g.milestones).size !== g.milestones.length) {
      fail('milestones', 'Hay metas intermedias repetidas.')
    }
  })
export type GoalInput = z.infer<typeof goalInputSchema>

export const goalStatusSchema = z.object({ status: z.enum(GOAL_STATUSES) })
export const goalEntrySchema = z.object({ value: amount })

export interface GoalPoint {
  /** Día local "AAAA-MM-DD". */
  date: string
  value: number
}

export interface Goal extends GoalInput {
  id: string
  status: GoalStatus
  exerciseName: string | null
  /** Valor actual, o null si todavía no hay registros. En `habit`, no se usa. */
  current: number | null
  /** Registros en orden de fecha. En `habit`, uno por día cumplido. */
  history: GoalPoint[]
}

export function goalUnit(goal: Pick<GoalInput, 'metric' | 'unit' | 'measurement'>): string {
  switch (goal.metric) {
    case 'exercise_weight':
      return 'kg'
    case 'measurement':
      return MEASUREMENTS.find((m) => m.key === goal.measurement)?.unit ?? ''
    case 'sessions':
      return 'entrenamientos'
    case 'habit':
      return 'días por semana'
    case 'manual':
      return goal.unit ?? ''
  }
}

/** Porcentaje entre el inicio y la meta. Sirve también para metas que bajan. */
export function progressPercent(start: number, target: number, current: number | null): number {
  if (current === null || start === target) return 0
  const ratio = (current - start) / (target - start)
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100)
}

export const isReached = (g: Pick<Goal, 'startValue' | 'targetValue' | 'current'>, value: number) =>
  g.current !== null && (g.targetValue >= g.startValue ? g.current >= value : g.current <= value)

/** Días de esta semana y semanas seguidas cumpliendo el hábito. La actual suma si ya se cumplió. */
export function habitStatus(days: readonly string[], today: string, perWeek: number) {
  const weeks = weeklyActivity(days, today, 260)
  const current = weeks.at(-1)?.days ?? 0
  let streak = current >= perWeek ? 1 : 0
  for (let i = weeks.length - 2; i >= 0 && weeks[i]!.days >= perWeek; i--) streak++
  return { thisWeek: current, streak, doneToday: days.includes(today) }
}

const MIN_BMI = 18.5
/** Cambio máximo por objetivo y por semana, como parte del peso inicial. */
const MAX_CHANGE = 0.1
const MAX_WEEKLY = { loss: 0.01, gain: 0.005 }

/**
 * RN-012: límites conservadores para metas de peso. Devuelve qué corregir, o null si está bien.
 * Son una barrera general, no una indicación médica.
 */
export function weightGoalIssue(
  goal: Pick<GoalInput, 'measurement' | 'startValue' | 'targetValue' | 'startDate' | 'targetDate'>,
  heightCm: number | null,
): string | null {
  if (goal.measurement !== ('weightKg' satisfies MeasurementKey)) return null
  const { startValue: start, targetValue: target } = goal
  const loses = target < start
  if (loses && heightCm) {
    const lowest = Math.ceil(MIN_BMI * (heightCm / 100) ** 2)
    if (target < lowest) {
      return `Para tu altura, no recomendamos bajar de ${lowest} kg. Consultalo con un profesional.`
    }
  }
  const change = Math.abs(target - start)
  // Margen para el redondeo: 10 % de 72,3 no debería rechazar 65,1.
  if (change > start * MAX_CHANGE + 0.05) {
    const limit = start * (loses ? 1 - MAX_CHANGE : 1 + MAX_CHANGE)
    return `Es un cambio grande para un solo objetivo. Empezá con una meta de hasta ${Math.round(limit)} kg.`
  }
  if (goal.targetDate) {
    const weekly = start * (loses ? MAX_WEEKLY.loss : MAX_WEEKLY.gain)
    const earliest = addDays(goal.startDate, Math.ceil((change / weekly) * 7 - 0.001))
    if (goal.targetDate < earliest) {
      const [y, m, d] = earliest.split('-')
      return `Es un cambio muy rápido. Date tiempo hasta el ${d}/${m}/${y} o más.`
    }
  }
  return null
}
