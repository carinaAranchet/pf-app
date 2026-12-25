import {
  bodyMeasurements,
  exercises,
  profiles,
  sessionExercises,
  sessionSets,
  workoutSessions,
  type Db,
  type Tx,
} from '@pf/db'
import type { Measurement, SaveMeasurementInput, TrainedExercise } from '@pf/shared'
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm'

/**
 * Ejercicios con series registradas, primero los del último entrenamiento y, de esos, los de más
 * carga. Incluye los ya despublicados.
 */
export async function listTrainedExercises(db: Db, userId: string): Promise<TrainedExercise[]> {
  const lastDate = sql<string>`max(${workoutSessions.startedAt})`
  return db
    .select({
      id: exercises.id,
      name: exercises.name,
      sessionCount: sql<number>`count(distinct ${workoutSessions.id})`.mapWith(Number),
      lastDate,
    })
    .from(workoutSessions)
    .innerJoin(sessionExercises, eq(sessionExercises.sessionId, workoutSessions.id))
    .innerJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(eq(workoutSessions.userId, userId))
    .groupBy(exercises.id)
    .orderBy(desc(lastDate), sql`max(${sessionSets.weightKg}) desc nulls last`, exercises.name)
}

const columns = {
  date: bodyMeasurements.date,
  weightKg: bodyMeasurements.weightKg,
  waistCm: bodyMeasurements.waistCm,
  hipCm: bodyMeasurements.hipCm,
  chestCm: bodyMeasurements.chestCm,
  armCm: bodyMeasurements.armCm,
  thighCm: bodyMeasurements.thighCm,
}

export async function listMeasurements(
  db: Db,
  userId: string,
  limit: number,
): Promise<Measurement[]> {
  return db
    .select(columns)
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.userId, userId))
    .orderBy(desc(bodyMeasurements.date))
    .limit(limit)
}

/** El peso del perfil es siempre el último registrado. */
async function syncProfileWeight(tx: Tx, userId: string) {
  const [latest] = await tx
    .select({ weightKg: bodyMeasurements.weightKg })
    .from(bodyMeasurements)
    .where(and(eq(bodyMeasurements.userId, userId), isNotNull(bodyMeasurements.weightKg)))
    .orderBy(desc(bodyMeasurements.date))
    .limit(1)
  if (latest) {
    await tx.update(profiles).set({ weightKg: latest.weightKg }).where(eq(profiles.id, userId))
  }
}

/** Guarda las medidas del día. Repetirlo reemplaza la fila en lugar de duplicarla. */
export async function saveMeasurement(
  db: Db,
  userId: string,
  date: string,
  input: SaveMeasurementInput,
) {
  await db.transaction(async (tx) => {
    await tx
      .insert(bodyMeasurements)
      .values({ userId, date, ...input })
      .onConflictDoUpdate({
        target: [bodyMeasurements.userId, bodyMeasurements.date],
        set: input,
      })
    await syncProfileWeight(tx, userId)
  })
}

export async function deleteMeasurement(db: Db, userId: string, date: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .delete(bodyMeasurements)
      .where(and(eq(bodyMeasurements.userId, userId), eq(bodyMeasurements.date, date)))
      .returning({ date: bodyMeasurements.date })
    await syncProfileWeight(tx, userId)
    return rows.length > 0
  })
}
