import {
  exerciseAlternatives,
  exerciseContraindications,
  exercises,
  userFavoriteExercises,
  userRestrictions,
  type Db,
  type ExerciseRow,
} from '@pf/db'
import { and, asc, eq, inArray } from 'drizzle-orm'

export interface ContraindicationRow {
  exerciseId: string
  bodyZone: (typeof exerciseContraindications.$inferSelect)['bodyZone']
  type: (typeof exerciseContraindications.$inferSelect)['type']
}

export async function listPublishedExercises(db: Db): Promise<ExerciseRow[]> {
  return db
    .select()
    .from(exercises)
    .where(eq(exercises.isPublished, true))
    .orderBy(asc(exercises.name))
}

export async function findExerciseBySlug(db: Db, slug: string): Promise<ExerciseRow | undefined> {
  const [row] = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.slug, slug), eq(exercises.isPublished, true)))
    .limit(1)
  return row
}

export async function findExerciseById(db: Db, id: string): Promise<ExerciseRow | undefined> {
  const [row] = await db.select().from(exercises).where(eq(exercises.id, id)).limit(1)
  return row
}

/** Incluye los despublicados: una rutina guardada puede seguir usándolos. */
export async function listExercisesByIds(db: Db, ids: string[]): Promise<ExerciseRow[]> {
  if (ids.length === 0) return []
  return db.select().from(exercises).where(inArray(exercises.id, ids))
}

export async function listExercisesBySlugs(db: Db, slugs: string[]): Promise<ExerciseRow[]> {
  if (slugs.length === 0) return []
  return db
    .select()
    .from(exercises)
    .where(and(inArray(exercises.slug, slugs), eq(exercises.isPublished, true)))
}

export async function listContraindications(
  db: Db,
  exerciseIds?: string[],
): Promise<ContraindicationRow[]> {
  const query = db
    .select({
      exerciseId: exerciseContraindications.exerciseId,
      bodyZone: exerciseContraindications.bodyZone,
      type: exerciseContraindications.type,
    })
    .from(exerciseContraindications)
  if (exerciseIds) {
    if (exerciseIds.length === 0) return []
    return query.where(inArray(exerciseContraindications.exerciseId, exerciseIds))
  }
  return query
}

export async function listAlternatives(db: Db, exerciseId: string): Promise<ExerciseRow[]> {
  const rows = await db
    .select({ exercise: exercises })
    .from(exerciseAlternatives)
    .innerJoin(exercises, eq(exercises.id, exerciseAlternatives.alternativeId))
    .where(and(eq(exerciseAlternatives.exerciseId, exerciseId), eq(exercises.isPublished, true)))
    .orderBy(asc(exerciseAlternatives.position))
  return rows.map((r) => r.exercise)
}

export async function listFavoriteIds(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ id: userFavoriteExercises.exerciseId })
    .from(userFavoriteExercises)
    .where(eq(userFavoriteExercises.userId, userId))
  return new Set(rows.map((r) => r.id))
}

export async function listUserRestrictionTags(db: Db, userId: string) {
  return db
    .select({
      bodyZone: userRestrictions.bodyZone,
      type: userRestrictions.type,
      severity: userRestrictions.severity,
    })
    .from(userRestrictions)
    .where(eq(userRestrictions.userId, userId))
}

export async function addFavorite(db: Db, userId: string, exerciseId: string) {
  await db.insert(userFavoriteExercises).values({ userId, exerciseId }).onConflictDoNothing()
}

export async function removeFavorite(db: Db, userId: string, exerciseId: string) {
  await db
    .delete(userFavoriteExercises)
    .where(
      and(
        eq(userFavoriteExercises.userId, userId),
        eq(userFavoriteExercises.exerciseId, exerciseId),
      ),
    )
}
