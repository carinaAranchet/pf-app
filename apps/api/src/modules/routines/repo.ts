import {
  profiles,
  routineDays,
  routineItems,
  routines,
  routineVersions,
  type Db,
  type RoutineItemRow,
  type RoutineRow,
  type Tx,
} from '@pf/db'
import { ROUTINE_LIMITS, type RoutineDayInput } from '@pf/shared'
import { and, asc, count, countDistinct, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm'

export interface DayRow {
  id: string
  name: string
  items: RoutineItemRow[]
}

const owned = (userId: string, id: string) =>
  and(eq(routines.id, id), eq(routines.userId, userId), isNull(routines.archivedAt))

export async function listRoutines(db: Db, userId: string) {
  return db
    .select({
      id: routines.id,
      name: routines.name,
      isActive: routines.isActive,
      version: routines.currentVersion,
      updatedAt: routines.updatedAt,
      dayCount: countDistinct(routineDays.id),
      exerciseCount: count(routineItems.id),
    })
    .from(routines)
    .innerJoin(
      routineVersions,
      and(
        eq(routineVersions.routineId, routines.id),
        eq(routineVersions.number, routines.currentVersion),
      ),
    )
    .leftJoin(routineDays, eq(routineDays.versionId, routineVersions.id))
    .leftJoin(routineItems, eq(routineItems.dayId, routineDays.id))
    .where(and(eq(routines.userId, userId), isNull(routines.archivedAt)))
    .groupBy(routines.id)
    .orderBy(desc(routines.isActive), desc(routines.updatedAt))
}

export async function findRoutine(
  db: Db,
  userId: string,
  id: string,
): Promise<RoutineRow | undefined> {
  const [row] = await db.select().from(routines).where(owned(userId, id)).limit(1)
  return row
}

export async function findVersion(db: Db, routineId: string, number: number) {
  const [row] = await db
    .select()
    .from(routineVersions)
    .where(and(eq(routineVersions.routineId, routineId), eq(routineVersions.number, number)))
    .limit(1)
  return row
}

export async function listVersions(db: Db, routineId: string) {
  return db
    .select({
      version: routineVersions.number,
      createdAt: routineVersions.createdAt,
      dayCount: countDistinct(routineDays.id),
      exerciseCount: count(routineItems.id),
    })
    .from(routineVersions)
    .leftJoin(routineDays, eq(routineDays.versionId, routineVersions.id))
    .leftJoin(routineItems, eq(routineItems.dayId, routineDays.id))
    .where(eq(routineVersions.routineId, routineId))
    .groupBy(routineVersions.id)
    .orderBy(desc(routineVersions.number))
}

export async function listDays(db: Db, versionId: string): Promise<DayRow[]> {
  const days = await db
    .select()
    .from(routineDays)
    .where(eq(routineDays.versionId, versionId))
    .orderBy(asc(routineDays.position))
  if (days.length === 0) return []
  const items = await db
    .select()
    .from(routineItems)
    .where(
      inArray(
        routineItems.dayId,
        days.map((d) => d.id),
      ),
    )
    .orderBy(asc(routineItems.position))
  return days.map((d) => ({
    id: d.id,
    name: d.name,
    items: items.filter((i) => i.dayId === d.id),
  }))
}

/** Versiones creadas en las últimas 24 horas, también de rutinas archivadas. */
export async function countRecentVersions(db: Db, userId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(routineVersions)
    .innerJoin(routines, eq(routines.id, routineVersions.routineId))
    .where(
      and(
        eq(routines.userId, userId),
        gt(routineVersions.createdAt, sql`now() - interval '1 day'`),
      ),
    )
  return row!.n
}

async function insertVersion(tx: Tx, routineId: string, number: number, days: RoutineDayInput[]) {
  const versionId = crypto.randomUUID()
  await tx.insert(routineVersions).values({ id: versionId, routineId, number })
  // Los ids se generan acá para insertar todo en dos consultas.
  const withIds = days.map((d) => ({ ...d, id: crypto.randomUUID() }))
  await tx
    .insert(routineDays)
    .values(withIds.map((d, position) => ({ id: d.id, versionId, position, name: d.name })))
  const items = withIds.flatMap((d) =>
    d.items.map((item, position) => ({ ...item, dayId: d.id, position })),
  )
  if (items.length > 0) await tx.insert(routineItems).values(items)
}

/** Bloquea el perfil para que dos pedidos simultáneos no rompan el límite ni la rutina activa. */
async function lockUser(tx: Tx, userId: string) {
  await tx.select({ id: profiles.id }).from(profiles).where(eq(profiles.id, userId)).for('update')
}

/** Crea la rutina con su versión 1. Si el usuario no seguía ninguna, queda activa. */
export async function createRoutine(
  db: Db,
  userId: string,
  name: string,
  days: RoutineDayInput[],
): Promise<string | 'limit'> {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId)
    const existing = await tx
      .select({ isActive: routines.isActive })
      .from(routines)
      .where(and(eq(routines.userId, userId), isNull(routines.archivedAt)))
    if (existing.length >= ROUTINE_LIMITS.routinesPerUser) return 'limit'
    const id = crypto.randomUUID()
    await tx
      .insert(routines)
      .values({ id, userId, name, isActive: !existing.some((r) => r.isActive) })
    await insertVersion(tx, id, 1, days)
    return id
  })
}

/**
 * Guarda los cambios. `days: null` cambia solo el nombre y no crea una versión.
 * Falla con 'conflict' si la versión vigente ya no es `baseVersion`.
 */
export async function saveRoutine(
  db: Db,
  userId: string,
  id: string,
  input: { name: string; baseVersion: number; days: RoutineDayInput[] | null },
): Promise<'ok' | 'not_found' | 'conflict'> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(routines).where(owned(userId, id)).for('update')
    if (!row) return 'not_found'
    if (row.currentVersion !== input.baseVersion) return 'conflict'
    const currentVersion = input.days ? row.currentVersion + 1 : row.currentVersion
    if (input.days) await insertVersion(tx, id, currentVersion, input.days)
    await tx.update(routines).set({ name: input.name, currentVersion }).where(eq(routines.id, id))
    return 'ok'
  })
}

export async function activateRoutine(db: Db, userId: string, id: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId)
    const [row] = await tx.select().from(routines).where(owned(userId, id)).for('update')
    if (!row) return false
    if (row.isActive) return true
    await tx
      .update(routines)
      .set({ isActive: false })
      .where(and(eq(routines.userId, userId), eq(routines.isActive, true)))
    await tx.update(routines).set({ isActive: true }).where(eq(routines.id, id))
    return true
  })
}

export async function archiveRoutine(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(routines)
    .set({ archivedAt: new Date().toISOString(), isActive: false })
    .where(owned(userId, id))
    .returning({ id: routines.id })
  return rows.length > 0
}
