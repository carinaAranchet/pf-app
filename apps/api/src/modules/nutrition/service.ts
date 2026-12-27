import type { Db } from '@pf/db'
import {
  addDays,
  NUTRITION_LIMITS,
  type MealInput,
  type NutritionDay,
  type NutritionDaySummary,
} from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import * as repo from './repo'

const DAYS_LIMIT = 60

export async function getDay(db: Db, userId: string, date: string): Promise<NutritionDay> {
  const [meals, waterMl] = await Promise.all([
    repo.listMeals(db, userId, date),
    repo.getWater(db, userId, date),
  ])
  return { meals, waterMl }
}

/** Días con algo anotado, del más nuevo al más viejo (RF-057). */
export async function listDays(db: Db, userId: string): Promise<NutritionDaySummary[]> {
  const [meals, water] = await Promise.all([
    repo.listMealDays(db, userId, DAYS_LIMIT),
    repo.listWaterDays(db, userId, DAYS_LIMIT),
  ])
  const dates = [...new Set([...meals, ...water].map((d) => d.date))].sort().reverse()
  return dates.slice(0, DAYS_LIMIT).map((date) => ({
    date,
    meals: meals.find((m) => m.date === date)?.meals ?? 0,
    waterMl: water.find((w) => w.date === date)?.waterMl ?? 0,
  }))
}

function assertNotFuture(date: string) {
  // Un día de margen: en algunos husos horarios ya es mañana.
  if (date > addDays(new Date().toISOString().slice(0, 10), 1)) {
    throw new HTTPException(400, { message: 'La fecha no puede ser futura.' })
  }
}

export async function saveMeal(db: Db, userId: string, id: string, input: MealInput) {
  assertNotFuture(input.date)
  if ((await repo.countOthers(db, userId, input.date, id)) >= NUTRITION_LIMITS.mealsPerDay) {
    throw new HTTPException(409, { message: 'Ya anotaste muchas comidas ese día.' })
  }
  if (!(await repo.saveMeal(db, userId, id, input))) {
    throw new HTTPException(404, { message: 'No encontramos esa comida.' })
  }
}

export async function deleteMeal(db: Db, userId: string, id: string) {
  if (!(await repo.deleteMeal(db, userId, id))) {
    throw new HTTPException(404, { message: 'No encontramos esa comida.' })
  }
}

export async function saveWater(db: Db, userId: string, date: string, ml: number) {
  assertNotFuture(date)
  await repo.saveWater(db, userId, date, ml)
}
