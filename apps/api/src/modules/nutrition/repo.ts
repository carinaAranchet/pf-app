import { meals, waterLogs, type Db } from '@pf/db'
import type { Meal, MealInput } from '@pf/shared'
import { and, asc, count, desc, eq, ne } from 'drizzle-orm'

export async function listMeals(db: Db, userId: string, date: string): Promise<Meal[]> {
  return db
    .select({ id: meals.id, date: meals.date, type: meals.type, description: meals.description })
    .from(meals)
    .where(and(eq(meals.userId, userId), eq(meals.date, date)))
    .orderBy(asc(meals.type), asc(meals.createdAt))
}

/** Otras comidas de ese día, para el límite. */
export async function countOthers(db: Db, userId: string, date: string, id: string) {
  const [row] = await db
    .select({ n: count() })
    .from(meals)
    .where(and(eq(meals.userId, userId), eq(meals.date, date), ne(meals.id, id)))
  return row!.n
}

/** Devuelve false si el id ya es de otra persona. */
export async function saveMeal(db: Db, userId: string, id: string, input: MealInput) {
  const rows = await db
    .insert(meals)
    .values({ id, userId, ...input })
    .onConflictDoUpdate({ target: meals.id, set: input, setWhere: eq(meals.userId, userId) })
    .returning({ id: meals.id })
  return rows.length > 0
}

export async function deleteMeal(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(meals)
    .where(and(eq(meals.id, id), eq(meals.userId, userId)))
    .returning({ id: meals.id })
  return rows.length > 0
}

export async function getWater(db: Db, userId: string, date: string): Promise<number> {
  const [row] = await db
    .select({ ml: waterLogs.ml })
    .from(waterLogs)
    .where(and(eq(waterLogs.userId, userId), eq(waterLogs.date, date)))
  return row?.ml ?? 0
}

export async function saveWater(db: Db, userId: string, date: string, ml: number) {
  await db
    .insert(waterLogs)
    .values({ userId, date, ml })
    .onConflictDoUpdate({ target: [waterLogs.userId, waterLogs.date], set: { ml } })
}

export async function listMealDays(db: Db, userId: string, limit: number) {
  return db
    .select({ date: meals.date, meals: count() })
    .from(meals)
    .where(eq(meals.userId, userId))
    .groupBy(meals.date)
    .orderBy(desc(meals.date))
    .limit(limit)
}

export async function listWaterDays(db: Db, userId: string, limit: number) {
  return db
    .select({ date: waterLogs.date, waterMl: waterLogs.ml })
    .from(waterLogs)
    .where(and(eq(waterLogs.userId, userId), ne(waterLogs.ml, 0)))
    .orderBy(desc(waterLogs.date))
    .limit(limit)
}
