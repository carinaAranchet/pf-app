import {
  routineDays,
  routineItems,
  routines,
  routineVersions,
  sessionExercises,
  sessionSets,
  workoutSessions,
  type Db,
} from '@pf/db'
import type { PerformedSet, SaveSessionInput, SessionSummary } from '@pf/shared'
import { and, asc, count, desc, eq, exists, gt, inArray, ne, sql } from 'drizzle-orm'

/** Ítems planificados del día, o undefined si el día no es de una rutina del usuario. */
export async function findDayItemIds(
  db: Db,
  userId: string,
  dayId: string,
): Promise<Set<string> | undefined> {
  // Incluye rutinas archivadas: la sesión pudo hacerse sin conexión antes de eliminarla.
  const rows = await db
    .select({ itemId: routineItems.id })
    .from(routineDays)
    .innerJoin(routineVersions, eq(routineVersions.id, routineDays.versionId))
    .innerJoin(routines, eq(routines.id, routineVersions.routineId))
    .leftJoin(routineItems, eq(routineItems.dayId, routineDays.id))
    .where(and(eq(routineDays.id, dayId), eq(routines.userId, userId)))
  if (rows.length === 0) return undefined
  return new Set(rows.flatMap((r) => (r.itemId ? [r.itemId] : [])))
}

/** Otras sesiones guardadas en las últimas 24 horas. */
export async function countRecentSessions(db: Db, userId: string, exceptId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(workoutSessions)
    .where(
      and(
        eq(workoutSessions.userId, userId),
        ne(workoutSessions.id, exceptId),
        gt(workoutSessions.createdAt, sql`now() - interval '1 day'`),
      ),
    )
  return row!.n
}

/** Crea o reemplaza la sesión completa. Devuelve false si el id pertenece a otro usuario. */
export async function saveSession(
  db: Db,
  userId: string,
  id: string,
  { exercises, ...session }: SaveSessionInput,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    // El upsert bloquea la fila: dos envíos simultáneos de la misma sesión quedan en serie.
    const saved = await tx
      .insert(workoutSessions)
      .values({ id, userId, ...session })
      .onConflictDoUpdate({
        target: workoutSessions.id,
        set: session,
        setWhere: eq(workoutSessions.userId, userId),
      })
      .returning({ id: workoutSessions.id })
    if (saved.length === 0) return false

    await tx.delete(sessionExercises).where(eq(sessionExercises.sessionId, id))
    await tx
      .insert(sessionExercises)
      .values(
        exercises.map(({ sets: _sets, ...e }, position) => ({ ...e, sessionId: id, position })),
      )
    await tx
      .insert(sessionSets)
      .values(
        exercises.flatMap((e) =>
          e.sets.map((s, position) => ({ ...s, sessionExerciseId: e.id, position })),
        ),
      )
    return true
  })
}

export async function listSessions(
  db: Db,
  userId: string,
  limit: number,
): Promise<SessionSummary[]> {
  return db
    .select({
      id: workoutSessions.id,
      routineId: routines.id,
      routineName: routines.name,
      routineDayId: routineDays.id,
      dayName: routineDays.name,
      startedAt: workoutSessions.startedAt,
      durationSeconds: workoutSessions.durationSeconds,
      setCount: sql<number>`count(${sessionSets.id})`.mapWith(Number),
      volumeKg:
        sql<number>`coalesce(sum(${sessionSets.reps} * ${sessionSets.weightKg}), 0)`.mapWith(
          Number,
        ),
    })
    .from(workoutSessions)
    .innerJoin(routineDays, eq(routineDays.id, workoutSessions.routineDayId))
    .innerJoin(routineVersions, eq(routineVersions.id, routineDays.versionId))
    .innerJoin(routines, eq(routines.id, routineVersions.routineId))
    .leftJoin(sessionExercises, eq(sessionExercises.sessionId, workoutSessions.id))
    .leftJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
    .where(eq(workoutSessions.userId, userId))
    .groupBy(workoutSessions.id, routineDays.id, routines.id)
    .orderBy(desc(workoutSessions.startedAt))
    .limit(limit)
}

const entryColumns = {
  id: sessionExercises.id,
  exerciseId: sessionExercises.exerciseId,
  date: workoutSessions.startedAt,
  rpe: sessionExercises.rpe,
  pain: sessionExercises.pain,
}

const hasSets = (db: Db) =>
  exists(
    db
      .select({ one: sql`1` })
      .from(sessionSets)
      .where(eq(sessionSets.sessionExerciseId, sessionExercises.id)),
  )

/** Última aparición de cada ejercicio; con `withSets`, la última en la que se hizo alguna serie. */
export async function listLatestEntries(db: Db, userId: string, withSets: boolean) {
  return db
    .selectDistinctOn([sessionExercises.exerciseId], entryColumns)
    .from(sessionExercises)
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionExercises.sessionId))
    .where(and(eq(workoutSessions.userId, userId), withSets ? hasSets(db) : undefined))
    .orderBy(
      asc(sessionExercises.exerciseId),
      desc(workoutSessions.startedAt),
      desc(sessionExercises.position),
    )
}

export async function listExerciseEntries(
  db: Db,
  userId: string,
  exerciseId: string,
  limit: number,
) {
  return db
    .select(entryColumns)
    .from(sessionExercises)
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionExercises.sessionId))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        eq(sessionExercises.exerciseId, exerciseId),
        hasSets(db),
      ),
    )
    .orderBy(desc(workoutSessions.startedAt), desc(sessionExercises.position))
    .limit(limit)
}

export async function listSets(
  db: Db,
  sessionExerciseIds: string[],
): Promise<(PerformedSet & { sessionExerciseId: string })[]> {
  if (sessionExerciseIds.length === 0) return []
  return db
    .select({
      sessionExerciseId: sessionSets.sessionExerciseId,
      reps: sessionSets.reps,
      durationSeconds: sessionSets.durationSeconds,
      weightKg: sessionSets.weightKg,
    })
    .from(sessionSets)
    .where(inArray(sessionSets.sessionExerciseId, sessionExerciseIds))
    .orderBy(asc(sessionSets.position))
}
