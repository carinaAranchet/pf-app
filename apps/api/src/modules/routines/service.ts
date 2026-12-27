import type { Db, RoutineRow } from '@pf/db'
import {
  ROUTINE_LIMITS,
  ROUTINE_TEMPLATES,
  sortByBlock,
  type CreateRoutineInput,
  type RoutineDayInput,
  type RoutineDetail,
  type RoutineItemInput,
  type RoutineSummary,
  type RoutineVersionSummary,
  type UpdateRoutineInput,
} from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { toIso } from '../../lib/dates'
import { assertDailyLimit } from '../../lib/validate'
import * as catalogRepo from '../catalog/repo'
import { getExerciseSummaries } from '../catalog/service'
import { ensureProfile } from '../profile/repo'
import * as repo from './repo'

const VERSIONS_PER_DAY = 100

const notFound = () => new HTTPException(404, { message: 'No encontramos esa rutina.' })

async function requireRoutine(db: Db, userId: string, id: string): Promise<RoutineRow> {
  const row = await repo.findRoutine(db, userId, id)
  if (!row) throw notFound()
  return row
}

async function requireDays(db: Db, routineId: string, number: number) {
  const version = await repo.findVersion(db, routineId, number)
  if (!version) throw new HTTPException(404, { message: 'No encontramos esa versión.' })
  return { version, days: await repo.listDays(db, version.id) }
}

function toItemInput(item: RoutineItemInput): RoutineItemInput {
  return {
    exerciseId: item.exerciseId,
    block: item.block,
    sets: item.sets,
    repsMin: item.repsMin,
    repsMax: item.repsMax,
    durationSeconds: item.durationSeconds,
    weightKg: item.weightKg,
    restSeconds: item.restSeconds,
    notes: item.notes || null,
  }
}

/** Forma única de los días: solo los campos editables y los ejercicios ordenados por bloque. */
function normalizeDays(days: readonly { name: string; items: RoutineItemInput[] }[]) {
  return days.map((d): RoutineDayInput => ({
    name: d.name,
    items: sortByBlock(d.items).map(toItemInput),
  }))
}

const exerciseIds = (days: RoutineDayInput[]) =>
  new Set(days.flatMap((d) => d.items.map((i) => i.exerciseId)))

/** Solo se agregan ejercicios publicados; los que la rutina ya tenía se pueden conservar. */
async function assertExercisesAvailable(
  db: Db,
  days: RoutineDayInput[],
  alreadyUsed: Set<string> = new Set(),
) {
  const added = [...exerciseIds(days)].filter((id) => !alreadyUsed.has(id))
  const found = await catalogRepo.listExercisesByIds(db, added)
  if (found.filter((e) => e.isPublished).length !== added.length) {
    throw new HTTPException(400, { message: 'Uno de los ejercicios ya no está disponible.' })
  }
}

export async function listRoutines(db: Db, userId: string): Promise<RoutineSummary[]> {
  const routines = await repo.listRoutines(db, userId)
  return routines.map((r) => ({ ...r, updatedAt: toIso(r.updatedAt) }))
}

/** Detalle de la versión vigente o, si se indica `number`, de una versión anterior. */
export async function getRoutine(
  db: Db,
  userId: string,
  id: string,
  number?: number,
): Promise<RoutineDetail> {
  const routine = await requireRoutine(db, userId, id)
  const { version, days } = await requireDays(db, id, number ?? routine.currentVersion)
  const exercises = await getExerciseSummaries(
    db,
    userId,
    days.flatMap((d) => d.items.map((i) => i.exerciseId)),
  )
  return {
    id: routine.id,
    name: routine.name,
    isActive: routine.isActive,
    version: version.number,
    currentVersion: routine.currentVersion,
    versionCreatedAt: toIso(version.createdAt),
    days: days.map((d) => ({
      id: d.id,
      name: d.name,
      items: d.items.map((i) => ({
        id: i.id,
        ...toItemInput(i),
        exercise: exercises.get(i.exerciseId)!,
      })),
    })),
  }
}

async function insertRoutine(db: Db, userId: string, name: string, days: RoutineDayInput[]) {
  await ensureProfile(db, userId)
  assertDailyLimit(await repo.countRecentVersions(db, userId), VERSIONS_PER_DAY)
  const id = await repo.createRoutine(db, userId, name, days)
  if (id === 'limit') {
    throw new HTTPException(409, {
      message: `Llegaste al máximo de ${ROUTINE_LIMITS.routinesPerUser} rutinas. Eliminá alguna para crear otra.`,
    })
  }
  return getRoutine(db, userId, id)
}

export async function createRoutine(db: Db, userId: string, input: CreateRoutineInput) {
  const days = normalizeDays(input.days)
  await assertExercisesAvailable(db, days)
  return insertRoutine(db, userId, input.name, days)
}

export async function createFromTemplate(db: Db, userId: string, templateId: string) {
  const template = ROUTINE_TEMPLATES.find((t) => t.id === templateId)
  if (!template) throw new HTTPException(404, { message: 'No encontramos esa plantilla.' })

  const slugs = [...new Set(template.days.flatMap((d) => d.items.map((i) => i.slug)))]
  const rows = await catalogRepo.listExercisesBySlugs(db, slugs)
  const ids = new Map(rows.map((r) => [r.slug, r.id]))
  // Si un ejercicio se despublicó, la plantilla se crea sin él.
  const days = template.days.map((d) => ({
    name: d.name,
    items: d.items.flatMap((i) => {
      const exerciseId = ids.get(i.slug)
      return exerciseId ? [{ ...i, exerciseId }] : []
    }),
  }))
  return insertRoutine(db, userId, template.name, normalizeDays(days))
}

async function save(
  db: Db,
  userId: string,
  id: string,
  input: Parameters<typeof repo.saveRoutine>[3],
) {
  if (input.days) assertDailyLimit(await repo.countRecentVersions(db, userId), VERSIONS_PER_DAY)
  const result = await repo.saveRoutine(db, userId, id, input)
  if (result === 'not_found') throw notFound()
  if (result === 'conflict') {
    throw new HTTPException(409, {
      message:
        'La rutina cambió desde otro dispositivo. Volvé a abrirla para ver la última versión.',
    })
  }
  return getRoutine(db, userId, id)
}

/** Guarda la rutina. Solo crea una versión si cambió el contenido (RF-025). */
export async function updateRoutine(db: Db, userId: string, id: string, input: UpdateRoutineInput) {
  await requireRoutine(db, userId, id)
  // Se compara contra la versión que se editó; si ya no es la vigente, `save` devuelve conflicto.
  const base = normalizeDays((await requireDays(db, id, input.baseVersion)).days)
  const days = normalizeDays(input.days)
  await assertExercisesAvailable(db, days, exerciseIds(base))
  const changed = JSON.stringify(days) !== JSON.stringify(base)
  return save(db, userId, id, {
    name: input.name,
    baseVersion: input.baseVersion,
    days: changed ? days : null,
  })
}

export async function duplicateRoutine(db: Db, userId: string, id: string) {
  const routine = await requireRoutine(db, userId, id)
  const { days } = await requireDays(db, id, routine.currentVersion)
  const suffix = ' (copia)'
  const name = routine.name.slice(0, ROUTINE_LIMITS.nameLength - suffix.length) + suffix
  return insertRoutine(db, userId, name, normalizeDays(days))
}

export async function activateRoutine(db: Db, userId: string, id: string) {
  if (!(await repo.activateRoutine(db, userId, id))) throw notFound()
}

export async function removeRoutine(db: Db, userId: string, id: string) {
  if (!(await repo.archiveRoutine(db, userId, id))) throw notFound()
}

export async function listVersions(
  db: Db,
  userId: string,
  id: string,
): Promise<RoutineVersionSummary[]> {
  await requireRoutine(db, userId, id)
  const versions = await repo.listVersions(db, id)
  return versions.map((v) => ({ ...v, createdAt: toIso(v.createdAt) }))
}

/** Restaurar copia una versión anterior como versión nueva: el historial no se reescribe. */
export async function restoreVersion(db: Db, userId: string, id: string, number: number) {
  const routine = await requireRoutine(db, userId, id)
  const { days } = await requireDays(db, id, number)
  return save(db, userId, id, {
    name: routine.name,
    baseVersion: routine.currentVersion,
    days: number === routine.currentVersion ? null : normalizeDays(days),
  })
}
