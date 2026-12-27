import { z } from 'zod'

/** Comidas en texto libre, sin calorías ni puntajes (RF-053, RF-054). En el orden del día. */
export const MEAL_TYPES = ['desayuno', 'almuerzo', 'merienda', 'cena', 'colacion'] as const
export type MealType = (typeof MEAL_TYPES)[number]
export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  desayuno: 'Desayuno',
  almuerzo: 'Almuerzo',
  merienda: 'Merienda',
  cena: 'Cena',
  colacion: 'Colación',
}

export const NUTRITION_LIMITS = { description: 500, mealsPerDay: 20, waterMl: 10_000 } as const

/** PUT /v1/meals/:id — el id lo genera el cliente: reintentar no duplica la comida. */
export const mealInputSchema = z.object({
  date: z.iso.date(),
  type: z.enum(MEAL_TYPES),
  description: z.string().trim().min(1, 'Contá qué comiste.').max(NUTRITION_LIMITS.description),
})
export type MealInput = z.infer<typeof mealInputSchema>
export interface Meal extends MealInput {
  id: string
}

/** PUT /v1/water/:date — total del día, no lo que se suma. */
export const waterInputSchema = z.object({
  ml: z.number().int().min(0).max(NUTRITION_LIMITS.waterMl),
})

export interface NutritionDay {
  meals: Meal[]
  waterMl: number
}
/** Resumen para el historial (RF-057). */
export interface NutritionDaySummary {
  date: string
  meals: number
  waterMl: number
}
