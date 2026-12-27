import type { Db } from '@pf/db'
import type { ExerciseLog, LastPerformance, SaveSessionInput, SessionSummary } from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { toIso } from '../../lib/dates'
import { assertDailyLimit } from '../../lib/validate'
import { listExercisesByIds } from '../catalog/repo'
import { ensureProfile } from '../profile/repo'
import * as repo from './repo'

/** Alcanza para las 12 semanas que muestra Progreso, entrenando todos los días. */
const SESSIONS_LIMIT = 120
const HISTORY_LIMIT = 10
/** Alcanza para enviar juntas las sesiones de varias semanas sin conexión. */
const SESSIONS_PER_DAY = 50
/** Sesiones por ejercicio en el gráfico de cargas. */
const TREND_LIMIT = 60

/** Guarda una sesión terminada. Es idempotente: reenviarla no duplica nada. */
export async function saveSession(db: Db, userId: string, id: string, input: SaveSessionInput) {
  const profile = await ensureProfile(db, userId)

  assertDailyLimit(await repo.countRecentSessions(db, userId, id), SESSIONS_PER_DAY)
  const itemIds = await repo.findDayItemIds(db, userId, input.routineDayId)
  if (!itemIds) throw new HTTPException(400, { message: 'No encontramos el día de la rutina.' })
  if (input.exercises.some((e) => e.routineItemId && !itemIds.has(e.routineItemId))) {
    throw new HTTPException(400, { message: 'Un ejercicio no corresponde al día de la rutina.' })
  }
  const exerciseIds = [...new Set(input.exercises.map((e) => e.exerciseId))]
  if ((await listExercisesByIds(db, exerciseIds)).length !== exerciseIds.length) {
    throw new HTTPException(400, { message: 'No encontramos uno de los ejercicios.' })
  }

  // Sin consentimiento, el dolor se descarta en lugar de rechazar la sesión entera.
  const exercises = profile.healthDataConsentAt
    ? input.exercises
    : input.exercises.map((e) => ({ ...e, pain: null, painZone: null }))
  if (!(await repo.saveSession(db, userId, id, { ...input, exercises }))) {
    throw new HTTPException(404, { message: 'No encontramos esa sesión.' })
  }
}

export async function listSessions(db: Db, userId: string): Promise<SessionSummary[]> {
  const sessions = await repo.listSessions(db, userId, SESSIONS_LIMIT)
  return sessions.map((s) => ({ ...s, startedAt: toIso(s.startedAt) }))
}

type Entry = Awaited<ReturnType<typeof repo.listExerciseEntries>>[number]

async function withSets(db: Db, entries: Entry[]): Promise<(ExerciseLog & Entry)[]> {
  const sets = await repo.listSets(
    db,
    entries.map((e) => e.id),
  )
  return entries.map((e) => ({
    ...e,
    date: toIso(e.date),
    sets: sets
      .filter((s) => s.sessionExerciseId === e.id)
      .map(({ reps, durationSeconds, weightKg }) => ({ reps, durationSeconds, weightKg })),
  }))
}

/** Última carga y último dolor de cada ejercicio, para precargar la sesión (RF-034, RN-011). */
export async function listLastPerformance(db: Db, userId: string): Promise<LastPerformance[]> {
  const done = await repo.listLatestEntries(db, userId, true)
  const latest = await repo.listLatestEntries(db, userId, false)
  const logs = new Map((await withSets(db, done)).map((l) => [l.exerciseId, l]))
  return latest.map((e) => {
    const log = logs.get(e.exerciseId)
    return {
      exerciseId: e.exerciseId,
      date: log?.date ?? toIso(e.date),
      sets: log?.sets ?? [],
      rpe: log?.rpe ?? null,
      pain: e.pain,
    }
  })
}

export async function getExerciseHistory(
  db: Db,
  userId: string,
  exerciseId: string,
  full = false,
): Promise<ExerciseLog[]> {
  const limit = full ? TREND_LIMIT : HISTORY_LIMIT
  const entries = await repo.listExerciseEntries(db, userId, exerciseId, limit)
  return (await withSets(db, entries)).map(({ date, sets, rpe, pain }) => ({
    date,
    sets,
    rpe,
    pain,
  }))
}
