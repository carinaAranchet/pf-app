import { z } from 'zod'
import { exerciseSummarySchema, type Modality } from './catalog'

/** Bloques de un día, en el orden en que se ejecutan (RF-027). */
export const ROUTINE_BLOCKS = ['calentamiento', 'movilidad', 'principal', 'elongacion'] as const
export const routineBlockSchema = z.enum(ROUTINE_BLOCKS)
export type RoutineBlock = z.infer<typeof routineBlockSchema>

export const ROUTINE_BLOCK_LABELS: Record<RoutineBlock, string> = {
  calentamiento: 'Calentamiento',
  movilidad: 'Movilidad',
  principal: 'Principal',
  elongacion: 'Elongación',
}

export const ROUTINE_LIMITS = {
  routinesPerUser: 30,
  days: 7,
  itemsPerDay: 20,
  nameLength: 60,
} as const

/** Lo planificado para un ejercicio (RF-021). Se mide por repeticiones o por tiempo, nunca ambos. */
export const routineItemInputSchema = z
  .object({
    exerciseId: z.uuid(),
    block: routineBlockSchema,
    sets: z.number().int().min(1).max(20),
    repsMin: z.number().int().min(1).max(100).nullable(),
    repsMax: z.number().int().min(1).max(100).nullable(),
    durationSeconds: z.number().int().min(5).max(7200).nullable(),
    weightKg: z.number().min(0).max(500).nullable(),
    restSeconds: z.number().int().min(0).max(600),
    notes: z.string().trim().max(300).nullable(),
  })
  .refine((i) => (i.repsMin === null) === (i.repsMax === null), {
    message: 'Completá el mínimo y el máximo de repeticiones.',
    path: ['repsMax'],
  })
  .refine((i) => i.repsMin === null || i.repsMax === null || i.repsMax >= i.repsMin, {
    message: 'El máximo de repeticiones no puede ser menor que el mínimo.',
    path: ['repsMax'],
  })
  .refine((i) => (i.repsMin === null) !== (i.durationSeconds === null), {
    message: 'Indicá repeticiones o tiempo (uno de los dos).',
    path: ['durationSeconds'],
  })
export type RoutineItemInput = z.infer<typeof routineItemInputSchema>

export const routineDayInputSchema = z.object({
  name: z.string().trim().min(1, 'Ponele un nombre al día.').max(ROUTINE_LIMITS.nameLength),
  items: z.array(routineItemInputSchema).max(ROUTINE_LIMITS.itemsPerDay),
})
export type RoutineDayInput = z.infer<typeof routineDayInputSchema>

export const createRoutineSchema = z.object({
  name: z.string().trim().min(1, 'Ponele un nombre a la rutina.').max(ROUTINE_LIMITS.nameLength),
  days: z.array(routineDayInputSchema).min(1).max(ROUTINE_LIMITS.days),
})
export type CreateRoutineInput = z.infer<typeof createRoutineSchema>

/** `baseVersion` es la versión que se estaba editando: evita pisar cambios de otro dispositivo. */
export const updateRoutineSchema = createRoutineSchema.extend({
  baseVersion: z.number().int().min(1),
})
export type UpdateRoutineInput = z.infer<typeof updateRoutineSchema>

export const createFromTemplateSchema = z.object({ templateId: z.string().min(1).max(60) })

export const routineSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  isActive: z.boolean(),
  version: z.number().int(),
  dayCount: z.number().int(),
  exerciseCount: z.number().int(),
  updatedAt: z.string(),
})
export type RoutineSummary = z.infer<typeof routineSummarySchema>

export const routineItemSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  block: routineBlockSchema,
  sets: z.number().int(),
  repsMin: z.number().int().nullable(),
  repsMax: z.number().int().nullable(),
  durationSeconds: z.number().int().nullable(),
  weightKg: z.number().nullable(),
  restSeconds: z.number().int(),
  notes: z.string().nullable(),
  exercise: exerciseSummarySchema,
})
export type RoutineItem = z.infer<typeof routineItemSchema>

export const routineDaySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  items: z.array(routineItemSchema),
})
export type RoutineDay = z.infer<typeof routineDaySchema>

export const routineDetailSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  isActive: z.boolean(),
  /** Versión que se está mostrando. */
  version: z.number().int(),
  /** Versión vigente de la rutina. */
  currentVersion: z.number().int(),
  versionCreatedAt: z.string(),
  days: z.array(routineDaySchema),
})
export type RoutineDetail = z.infer<typeof routineDetailSchema>

export const routineVersionSummarySchema = z.object({
  version: z.number().int(),
  createdAt: z.string(),
  dayCount: z.number().int(),
  exerciseCount: z.number().int(),
})
export type RoutineVersionSummary = z.infer<typeof routineVersionSummarySchema>

/** Ordena por bloque, respetando el orden dentro de cada uno. */
export function sortByBlock<T extends { block: RoutineBlock }>(items: readonly T[]): T[] {
  return [...items].sort(
    (a, b) => ROUTINE_BLOCKS.indexOf(a.block) - ROUTINE_BLOCKS.indexOf(b.block),
  )
}

type Plan = Omit<RoutineItemInput, 'exerciseId'>

/** Valores iniciales al agregar un ejercicio, según su modalidad. */
export function defaultPlan(modality: Modality): Plan {
  const base = { repsMin: null, repsMax: null, durationSeconds: null, weightKg: null, notes: null }
  switch (modality) {
    case 'fuerza':
      return { ...base, block: 'principal', sets: 3, repsMin: 8, repsMax: 12, restSeconds: 90 }
    case 'estabilidad':
      return { ...base, block: 'principal', sets: 3, durationSeconds: 30, restSeconds: 45 }
    case 'movilidad':
      return { ...base, block: 'movilidad', sets: 2, durationSeconds: 30, restSeconds: 15 }
    case 'cardio':
      return { ...base, block: 'principal', sets: 1, durationSeconds: 600, restSeconds: 0 }
  }
}

const SECONDS_PER_REP = 4
const SECONDS_BETWEEN_EXERCISES = 45

/** Duración aproximada de un día, en minutos. */
export function estimateDayMinutes(
  items: readonly Pick<RoutineItemInput, 'sets' | 'repsMax' | 'durationSeconds' | 'restSeconds'>[],
): number {
  if (items.length === 0) return 0
  const work = items.reduce((total, i) => {
    const perSet = i.durationSeconds ?? (i.repsMax ?? 0) * SECONDS_PER_REP
    return total + i.sets * perSet + (i.sets - 1) * i.restSeconds
  }, 0)
  return Math.max(1, Math.round((work + (items.length - 1) * SECONDS_BETWEEN_EXERCISES) / 60))
}

/** 45 → "45 s", 90 → "1:30 min", 600 → "10 min". */
export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds} s`
  const rest = seconds % 60
  return `${Math.floor(seconds / 60)}${rest ? `:${String(rest).padStart(2, '0')}` : ''} min`
}

/** Resumen legible de lo planificado: "3 × 8–12 · 20 kg · descanso 1:30 min". */
export function formatPlan(
  item: Pick<
    RoutineItemInput,
    'sets' | 'repsMin' | 'repsMax' | 'durationSeconds' | 'weightKg' | 'restSeconds'
  >,
): string {
  const amount =
    item.durationSeconds !== null
      ? formatSeconds(item.durationSeconds)
      : item.repsMin === item.repsMax
        ? `${item.repsMin}`
        : `${item.repsMin}–${item.repsMax}`
  const parts = [`${item.sets} × ${amount}`]
  if (item.weightKg) parts.push(`${item.weightKg.toLocaleString('es-AR')} kg`)
  if (item.restSeconds) parts.push(`descanso ${formatSeconds(item.restSeconds)}`)
  return parts.join(' · ')
}
