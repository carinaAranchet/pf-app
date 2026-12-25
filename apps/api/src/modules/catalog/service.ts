import type { Db, ExerciseRow } from '@pf/db'
import {
  computeConflicts,
  type Difficulty,
  type Equipment,
  type ExerciseDetail,
  type ExerciseSummary,
  type Modality,
  type MuscleGroup,
} from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { asArray } from '../../lib/validate'
import { ensureProfile } from '../profile/repo'
import * as repo from './repo'

type RestrictionTag = Awaited<ReturnType<typeof repo.listUserRestrictionTags>>[number]

function toSummary(
  row: ExerciseRow,
  contraindications: repo.ContraindicationRow[],
  restrictions: RestrictionTag[],
  favorites: Set<string>,
): ExerciseSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    primaryMuscle: row.primaryMuscle as MuscleGroup,
    secondaryMuscles: asArray<MuscleGroup>(row.secondaryMuscles),
    equipment: asArray<Equipment>(row.equipment),
    difficulty: row.difficulty as Difficulty,
    modality: row.modality as Modality,
    mediaKey: row.mediaKey,
    isFavorite: favorites.has(row.id),
    conflicts: computeConflicts(
      restrictions,
      contraindications.filter((c) => c.exerciseId === row.id),
    ),
  }
}

/**
 * Catálogo completo con conflictos y favoritos ya calculados para el usuario.
 * Con un catálogo chico (~100 ejercicios) es más rápido mandar todo y filtrar en el cliente.
 */
export async function listExercises(db: Db, userId: string): Promise<ExerciseSummary[]> {
  const [rows, contraindications, restrictions, favorites] = await Promise.all([
    repo.listPublishedExercises(db),
    repo.listContraindications(db),
    repo.listUserRestrictionTags(db, userId),
    repo.listFavoriteIds(db, userId),
  ])
  return rows.map((row) => toSummary(row, contraindications, restrictions, favorites))
}

/** Resumen de ejercicios puntuales, por id, con los conflictos del usuario ya calculados. */
export async function getExerciseSummaries(
  db: Db,
  userId: string,
  ids: string[],
): Promise<Map<string, ExerciseSummary>> {
  const unique = [...new Set(ids)]
  const [rows, contraindications, restrictions, favorites] = await Promise.all([
    repo.listExercisesByIds(db, unique),
    repo.listContraindications(db, unique),
    repo.listUserRestrictionTags(db, userId),
    repo.listFavoriteIds(db, userId),
  ])
  return new Map(
    rows.map((row) => [row.id, toSummary(row, contraindications, restrictions, favorites)]),
  )
}

export async function getExercise(db: Db, userId: string, slug: string): Promise<ExerciseDetail> {
  const row = await repo.findExerciseBySlug(db, slug)
  if (!row) throw new HTTPException(404, { message: 'No encontramos ese ejercicio.' })

  const alternatives = await repo.listAlternatives(db, row.id)
  const [contraindications, restrictions, favorites] = await Promise.all([
    repo.listContraindications(db, [row.id, ...alternatives.map((a) => a.id)]),
    repo.listUserRestrictionTags(db, userId),
    repo.listFavoriteIds(db, userId),
  ])

  const summary = toSummary(row, contraindications, restrictions, favorites)
  const altSummaries = alternatives.map((a) =>
    toSummary(a, contraindications, restrictions, favorites),
  )
  // Primero las alternativas compatibles con las restricciones del usuario.
  altSummaries.sort((a, b) => a.conflicts.length - b.conflicts.length)

  return {
    ...summary,
    description: row.description,
    instructions: row.instructions,
    commonMistakes: row.commonMistakes,
    precautions: row.precautions,
    mediaCredit: row.mediaCredit,
    contraindications: contraindications
      .filter((c) => c.exerciseId === row.id)
      .map(({ bodyZone, type }) => ({ bodyZone, type })),
    alternatives: altSummaries,
  }
}

export async function setFavorite(db: Db, userId: string, exerciseId: string, favorite: boolean) {
  const exercise = await repo.findExerciseById(db, exerciseId)
  if (!exercise) throw new HTTPException(404, { message: 'No encontramos ese ejercicio.' })
  await ensureProfile(db, userId)
  if (favorite) await repo.addFavorite(db, userId, exerciseId)
  else await repo.removeFavorite(db, userId, exerciseId)
}
