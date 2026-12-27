import {
  bodyMeasurements,
  exercises,
  goalEntries,
  goals,
  sessionExercises,
  sessionSets,
  workoutSessions,
  type Db,
  type GoalRow,
} from '@pf/db'
import type { GoalInput, GoalStatus } from '@pf/shared'
import { and, asc, count, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm'

export type GoalWithExercise = GoalRow & { exerciseName: string | null }

export async function listGoals(db: Db, userId: string): Promise<GoalWithExercise[]> {
  const rows = await db
    .select({ goal: goals, exerciseName: exercises.name })
    .from(goals)
    .leftJoin(exercises, eq(exercises.id, goals.exerciseId))
    .where(eq(goals.userId, userId))
    .orderBy(asc(goals.status), desc(goals.createdAt))
  return rows.map((r) => ({ ...r.goal, exerciseName: r.exerciseName }))
}

export async function countOpen(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(goals)
    .where(and(eq(goals.userId, userId), inArray(goals.status, ['active', 'paused'])))
  return row!.n
}

const owned = (userId: string, id: string) => and(eq(goals.id, id), eq(goals.userId, userId))

export async function findGoal(db: Db, userId: string, id: string): Promise<GoalRow | undefined> {
  const [row] = await db.select().from(goals).where(owned(userId, id)).limit(1)
  return row
}

export async function insertGoal(db: Db, userId: string, input: GoalInput): Promise<string> {
  const [row] = await db
    .insert(goals)
    .values({ ...input, userId })
    .returning({ id: goals.id })
  return row!.id
}

export async function updateGoal(db: Db, userId: string, id: string, input: GoalInput) {
  await db.update(goals).set(input).where(owned(userId, id))
}

export async function setStatus(
  db: Db,
  userId: string,
  id: string,
  status: GoalStatus,
  closedAt: string | null,
): Promise<boolean> {
  const rows = await db
    .update(goals)
    .set({ status, closedAt })
    .where(owned(userId, id))
    .returning({ id: goals.id })
  return rows.length > 0
}

export async function deleteGoal(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db.delete(goals).where(owned(userId, id)).returning({ id: goals.id })
  return rows.length > 0
}

export async function saveEntry(db: Db, goalId: string, date: string, value: number) {
  await db
    .insert(goalEntries)
    .values({ goalId, date, value })
    .onConflictDoUpdate({ target: [goalEntries.goalId, goalEntries.date], set: { value } })
}

export async function deleteEntry(db: Db, goalId: string, date: string) {
  await db
    .delete(goalEntries)
    .where(and(eq(goalEntries.goalId, goalId), eq(goalEntries.date, date)))
}

export async function listEntries(db: Db, goalIds: string[]) {
  if (goalIds.length === 0) return []
  return db
    .select({ goalId: goalEntries.goalId, date: goalEntries.date, value: goalEntries.value })
    .from(goalEntries)
    .where(inArray(goalEntries.goalId, goalIds))
    .orderBy(asc(goalEntries.date))
}

/** Peso máximo de cada entrenamiento, por ejercicio. */
export async function listBestWeights(db: Db, userId: string, exerciseIds: string[]) {
  if (exerciseIds.length === 0) return []
  return db
    .select({
      exerciseId: sessionExercises.exerciseId,
      at: workoutSessions.startedAt,
      value: sql<number>`max(${sessionSets.weightKg})`.mapWith(Number),
    })
    .from(workoutSessions)
    .innerJoin(sessionExercises, eq(sessionExercises.sessionId, workoutSessions.id))
    .innerJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        inArray(sessionExercises.exerciseId, exerciseIds),
        isNotNull(sessionSets.weightKg),
      ),
    )
    .groupBy(workoutSessions.id, sessionExercises.exerciseId)
    .orderBy(asc(workoutSessions.startedAt))
}

export async function listSessionStarts(db: Db, userId: string): Promise<string[]> {
  const rows = await db
    .select({ at: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(eq(workoutSessions.userId, userId))
    .orderBy(asc(workoutSessions.startedAt))
  return rows.map((r) => r.at)
}

export async function listMeasurements(db: Db, userId: string) {
  return db
    .select()
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.userId, userId))
    .orderBy(asc(bodyMeasurements.date))
}
