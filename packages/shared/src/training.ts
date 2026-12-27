import { z } from 'zod'
import { bodyZoneSchema } from './restrictions'

/** RN-011: a partir de este nivel de dolor se sugiere detener el ejercicio y no subir la carga. */
export const PAIN_STOP_LEVEL = 7

/** Lo efectivamente realizado en una serie (RF-030). Por repeticiones o por tiempo. */
export const sessionSetSchema = z
  .object({
    id: z.uuid(),
    reps: z.number().int().min(0).max(200).nullable(),
    durationSeconds: z.number().int().min(1).max(7200).nullable(),
    weightKg: z.number().min(0).max(500).nullable(),
    completedAt: z.iso.datetime(),
  })
  .refine((s) => (s.reps === null) !== (s.durationSeconds === null), {
    message: 'Indicá repeticiones o tiempo (uno de los dos).',
    path: ['reps'],
  })
export type SessionSet = z.infer<typeof sessionSetSchema>

export const sessionExerciseInputSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  /** Lo que estaba planificado. Si se sustituyó, el ejercicio del ítem es otro (RF-036). */
  routineItemId: z.uuid().nullable(),
  /** Dificultad percibida, de 1 a 10 (RF-032). */
  rpe: z.number().int().min(1).max(10).nullable(),
  /** Dolor, de 0 a 10 (RF-033). Dato de salud: solo se guarda con consentimiento. */
  pain: z.number().int().min(0).max(10).nullable(),
  painZone: bodyZoneSchema.nullable(),
  /** Sin series = no se hizo. */
  sets: z.array(sessionSetSchema).max(50),
})
export type SessionExerciseInput = z.infer<typeof sessionExerciseInputSchema>

/**
 * PUT /v1/sessions/:id — sesión terminada completa. Los ids los genera el cliente, así que
 * reintentar el envío nunca duplica datos.
 */
export const saveSessionSchema = z
  .object({
    routineDayId: z.uuid(),
    startedAt: z.iso.datetime(),
    finishedAt: z.iso.datetime(),
    /** Duración sin contar las pausas. */
    durationSeconds: z.number().int().min(0).max(86400),
    /** Fatiga general al terminar, de 1 a 10 (RF-033). */
    fatigue: z.number().int().min(1).max(10).nullable(),
    exercises: z.array(sessionExerciseInputSchema).min(1).max(60),
  })
  .refine((s) => Date.parse(s.finishedAt) >= Date.parse(s.startedAt), {
    message: 'La sesión no puede terminar antes de empezar.',
    path: ['finishedAt'],
  })
  .refine((s) => s.exercises.some((e) => e.sets.length > 0), {
    message: 'Registrá al menos una serie.',
    path: ['exercises'],
  })
  .refine((s) => s.exercises.reduce((n, e) => n + e.sets.length, 0) <= 500, {
    message: 'Son demasiadas series para una sesión.',
    path: ['exercises'],
  })
export type SaveSessionInput = z.infer<typeof saveSessionSchema>

export interface SessionSummary {
  id: string
  routineId: string
  routineName: string
  routineDayId: string
  dayName: string
  startedAt: string
  durationSeconds: number
  setCount: number
  volumeKg: number
}

export interface PerformedSet {
  reps: number | null
  durationSeconds: number | null
  weightKg: number | null
}

/** Lo hecho en un ejercicio en una sesión (RF-034). */
export interface ExerciseLog {
  date: string
  sets: PerformedSet[]
  rpe: number | null
  pain: number | null
}

/** Última vez que se hizo cada ejercicio. `pain` es el último dolor anotado, aunque no haya series. */
export interface LastPerformance extends ExerciseLog {
  exerciseId: string
}

/** Volumen: repeticiones × peso. Las series sin peso no suman. */
export function volumeOf(sets: readonly PerformedSet[]): number {
  return sets.reduce((total, s) => total + (s.reps ?? 0) * (s.weightKg ?? 0), 0)
}

export const isHighPain = (pain: number | null | undefined) => (pain ?? 0) >= PAIN_STOP_LEVEL

/**
 * Valores para precargar la próxima serie: repite la anterior o usa lo planificado y, si no hay
 * peso planificado, la última carga. Tras un dolor alto nunca propone más peso que la última vez
 * (RN-011).
 */
export function suggestSet(
  plan: { repsMin: number | null; durationSeconds: number | null; weightKg: number | null },
  done: readonly PerformedSet[],
  last?: Pick<ExerciseLog, 'sets' | 'pain'>,
): PerformedSet {
  const previous = done.at(-1)
  if (previous) {
    const { reps, durationSeconds, weightKg } = previous
    return { reps, durationSeconds, weightKg }
  }
  const lastWeight = last?.sets[0]?.weightKg ?? null
  let weightKg = plan.weightKg ?? lastWeight
  if (isHighPain(last?.pain) && weightKg !== null && lastWeight !== null) {
    weightKg = Math.min(weightKg, lastWeight)
  }
  return { reps: plan.repsMin, durationSeconds: plan.durationSeconds, weightKg }
}
