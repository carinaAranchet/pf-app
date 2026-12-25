import {
  defaultPlan,
  volumeOf,
  type BodyZone,
  type ExerciseSummary,
  type PerformedSet,
  type RoutineDay,
  type RoutineDetail,
  type RoutineItemInput,
  type SaveSessionInput,
  type SessionSet,
  type SessionSummary,
} from '@pf/shared'

/** Lógica de una sesión, sin Vue ni almacenamiento. Los tiempos son timestamps en milisegundos. */
export interface LocalExercise {
  id: string
  routineItemId: string | null
  exercise: ExerciseSummary
  plan: Omit<RoutineItemInput, 'exerciseId'>
  rpe: number | null
  pain: number | null
  painZone: BodyZone | null
  sets: SessionSet[]
}

export interface LocalSession {
  id: string
  userId: string
  /** active: en curso · pending: terminada, falta enviarla · synced: guardada en el servidor. */
  status: 'active' | 'pending' | 'synced'
  /** Motivo por el que el servidor la rechazó, si pasó. */
  syncError: string | null
  routineId: string
  routineName: string
  dayId: string
  dayName: string
  startedAt: number
  finishedAt: number | null
  pausedAt: number | null
  pausedMs: number
  /** Fin del descanso en curso. Es un timestamp: sigue bien aunque se bloquee el celular. */
  restEndsAt: number | null
  current: number
  fatigue: number | null
  exercises: LocalExercise[]
}

export function createSession(
  userId: string,
  routine: RoutineDetail,
  day: RoutineDay,
  now: number,
): LocalSession {
  return {
    id: crypto.randomUUID(),
    userId,
    status: 'active',
    syncError: null,
    routineId: routine.id,
    routineName: routine.name,
    dayId: day.id,
    dayName: day.name,
    startedAt: now,
    finishedAt: null,
    pausedAt: null,
    pausedMs: 0,
    restEndsAt: null,
    current: 0,
    fatigue: null,
    exercises: day.items.map(({ id, exerciseId: _exerciseId, exercise, ...plan }) => ({
      id: crypto.randomUUID(),
      routineItemId: id,
      exercise,
      plan,
      rpe: null,
      pain: null,
      painZone: null,
      sets: [],
    })),
  }
}

export function elapsedMs(s: LocalSession, now: number): number {
  const end = s.pausedAt ?? s.finishedAt ?? now
  return Math.max(0, end - s.startedAt - s.pausedMs)
}

export const isDone = (e: LocalExercise) => e.sets.length >= e.plan.sets

export function addSet(s: LocalSession, set: PerformedSet, now: number) {
  const exercise = s.exercises[s.current]!
  exercise.sets.push({ ...set, id: crypto.randomUUID(), completedAt: new Date(now).toISOString() })
  const finished = s.exercises.every(isDone)
  s.restEndsAt =
    exercise.plan.restSeconds > 0 && !finished ? now + exercise.plan.restSeconds * 1000 : null
}

export function pause(s: LocalSession, now: number) {
  if (s.pausedAt !== null) return
  s.pausedAt = now
  s.restEndsAt = null
}

export function resume(s: LocalSession, now: number) {
  if (s.pausedAt === null) return
  s.pausedMs += now - s.pausedAt
  s.pausedAt = null
}

/**
 * Sustituye el ejercicio actual (RF-036). Si ya tenía series, se conservan y el nuevo ejercicio
 * se agrega después con las que faltan.
 */
export function substitute(s: LocalSession, exercise: ExerciseSummary) {
  const old = s.exercises[s.current]!
  const fresh = defaultPlan(exercise.modality)
  const sameMeasure = (fresh.durationSeconds === null) === (old.plan.durationSeconds === null)
  const replacement: LocalExercise = {
    id: crypto.randomUUID(),
    routineItemId: old.routineItemId,
    exercise,
    plan: {
      ...(sameMeasure ? old.plan : fresh),
      block: old.plan.block,
      sets: Math.max(1, old.plan.sets - old.sets.length),
      weightKg: null,
      notes: null,
    },
    rpe: null,
    pain: null,
    painZone: null,
    sets: [],
  }
  // Se conserva también si anotó dolor: ese dato importa la próxima vez (RN-011).
  if (old.sets.length === 0 && old.pain === null) {
    s.exercises[s.current] = replacement
    return
  }
  old.plan = { ...old.plan, sets: old.sets.length }
  s.exercises.splice(s.current + 1, 0, replacement)
  s.current += 1
  s.restEndsAt = null
}

export function finish(s: LocalSession, fatigue: number | null, now: number) {
  resume(s, now)
  s.finishedAt = now
  s.restEndsAt = null
  s.fatigue = fatigue
  s.status = 'pending'
}

export function toSaveInput(s: LocalSession): SaveSessionInput {
  // Si el reloj del celular se atrasó durante la sesión, el fin nunca queda antes del inicio.
  const finishedAt = Math.max(s.startedAt, s.finishedAt ?? s.startedAt)
  return {
    routineDayId: s.dayId,
    startedAt: new Date(s.startedAt).toISOString(),
    finishedAt: new Date(finishedAt).toISOString(),
    durationSeconds: Math.min(86400, Math.round(elapsedMs(s, finishedAt) / 1000)),
    fatigue: s.fatigue,
    exercises: s.exercises.map((e) => ({
      id: e.id,
      exerciseId: e.exercise.id,
      routineItemId: e.routineItemId,
      rpe: e.rpe,
      pain: e.pain,
      painZone: e.pain ? e.painZone : null,
      sets: e.sets,
    })),
  }
}

export function summarize(s: LocalSession): SessionSummary {
  const sets = s.exercises.flatMap((e) => e.sets)
  return {
    id: s.id,
    routineId: s.routineId,
    routineName: s.routineName,
    routineDayId: s.dayId,
    dayName: s.dayName,
    startedAt: new Date(s.startedAt).toISOString(),
    durationSeconds: Math.round(elapsedMs(s, s.finishedAt ?? s.startedAt) / 1000),
    setCount: sets.length,
    volumeKg: volumeOf(sets),
  }
}

/** Sesión anterior del mismo día de la misma rutina, aunque la rutina haya cambiado de versión. */
export function previousSession(
  current: SessionSummary,
  history: readonly SessionSummary[],
): SessionSummary | null {
  return (
    history
      .filter(
        (h) =>
          h.id !== current.id &&
          h.routineId === current.routineId &&
          h.dayName === current.dayName &&
          Date.parse(h.startedAt) < Date.parse(current.startedAt),
      )
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0] ?? null
  )
}

/** 65000 → "1:05"; con horas, "1:02:05". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

export function formatSet(set: PerformedSet): string {
  const weight = set.weightKg ? ` × ${set.weightKg.toLocaleString('es-AR')} kg` : ''
  if (set.reps === null) return `${set.durationSeconds} s${weight}`
  return weight ? `${set.reps}${weight}` : `${set.reps} reps`
}
