import { z } from 'zod'
import { equipmentSchema } from './catalog'
import {
  bodyZoneSchema,
  restrictionSeveritySchema,
  restrictionSourceSchema,
  restrictionTypeSchema,
} from './restrictions'

export const ACTIVITY_LEVELS = ['sedentario', 'ligero', 'moderado', 'alto'] as const
export const TRAINING_GOALS = [
  'salud_general',
  'ganar_fuerza',
  'ganar_musculo',
  'perder_grasa',
  'mejorar_resistencia',
  'mejorar_movilidad',
  'rendimiento_deportivo',
] as const
export const SESSION_MINUTES = [20, 30, 45, 60, 90] as const

export const activityLevelSchema = z.enum(ACTIVITY_LEVELS)
export const trainingGoalSchema = z.enum(TRAINING_GOALS)

export type ActivityLevel = z.infer<typeof activityLevelSchema>
export type TrainingGoal = z.infer<typeof trainingGoalSchema>

export const ACTIVITY_LEVEL_LABELS: Record<ActivityLevel, { label: string; hint: string }> = {
  sedentario: { label: 'Sedentario', hint: 'Casi no hago actividad física' },
  ligero: { label: 'Ligero', hint: '1 o 2 veces por semana' },
  moderado: { label: 'Moderado', hint: '3 o 4 veces por semana' },
  alto: { label: 'Alto', hint: '5 o más veces por semana' },
}

export const TRAINING_GOAL_LABELS: Record<TrainingGoal, { label: string; hint: string }> = {
  salud_general: { label: 'Sentirme mejor', hint: 'Salud general y energía' },
  ganar_fuerza: { label: 'Ganar fuerza', hint: 'Levantar más y con mejor técnica' },
  ganar_musculo: { label: 'Ganar músculo', hint: 'Aumentar masa muscular' },
  perder_grasa: { label: 'Bajar grasa', hint: 'Mejorar la composición corporal' },
  mejorar_resistencia: { label: 'Más resistencia', hint: 'Aguantar más tiempo' },
  mejorar_movilidad: { label: 'Más movilidad', hint: 'Flexibilidad y rango de movimiento' },
  rendimiento_deportivo: { label: 'Rendir en mi deporte', hint: 'Complementar otro deporte' },
}

export const profileSchema = z.object({
  id: z.uuid(),
  displayName: z.string().nullable(),
  birthYear: z.number().int().nullable(),
  heightCm: z.number().nullable(),
  weightKg: z.number().nullable(),
  activityLevel: activityLevelSchema.nullable(),
  trainingGoal: trainingGoalSchema.nullable(),
  daysPerWeek: z.number().int().nullable(),
  sessionMinutes: z.number().int().nullable(),
  termsVersion: z.string().nullable(),
  healthDataConsentAt: z.string().nullable(),
  onboardingCompletedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Profile = z.infer<typeof profileSchema>

// Se calcula al validar: en Workers, el reloj marca 1970 mientras se cargan los módulos.
const currentYear = () => new Date().getFullYear()

const NO_CHANGES = 'No hay cambios para guardar.'
const hasChanges = (input: object) => Object.values(input).some((v) => v !== undefined)

/** PATCH /v1/profile: todos los campos son opcionales; null borra el valor. */
export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(60).nullable(),
    birthYear: z
      .number()
      .int()
      .refine((year) => year >= currentYear() - 100, 'Revisá el año de nacimiento.')
      .refine((year) => year <= currentYear() - 18, 'Por ahora la app es para mayores de 18 años.')
      .nullable(),
    heightCm: z.number().min(100).max(250).nullable(),
    weightKg: z.number().min(30).max(300).nullable(),
    activityLevel: activityLevelSchema.nullable(),
    trainingGoal: trainingGoalSchema.nullable(),
    daysPerWeek: z.number().int().min(1).max(7).nullable(),
    sessionMinutes: z.number().int().min(10).max(180).nullable(),
  })
  .partial()
  .refine(hasChanges, NO_CHANGES)
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

export const updateEquipmentSchema = z.object({
  equipment: z.array(equipmentSchema).max(20),
})

export const restrictionSchema = z.object({
  id: z.uuid(),
  bodyZone: bodyZoneSchema,
  type: restrictionTypeSchema,
  severity: restrictionSeveritySchema,
  source: restrictionSourceSchema,
  notes: z.string().nullable(),
  createdAt: z.string(),
})
export type Restriction = z.infer<typeof restrictionSchema>

export const createRestrictionSchema = z.object({
  bodyZone: bodyZoneSchema,
  type: restrictionTypeSchema,
  severity: restrictionSeveritySchema,
  source: restrictionSourceSchema,
  notes: z.string().trim().max(500).nullable().optional(),
})
export type CreateRestrictionInput = z.infer<typeof createRestrictionSchema>

export const updateRestrictionSchema = createRestrictionSchema
  .partial()
  .refine(hasChanges, NO_CHANGES)

export const meResponseSchema = z.object({
  user: z.object({ id: z.uuid(), email: z.string().nullable() }),
  profile: profileSchema,
  equipment: z.array(equipmentSchema),
  restrictions: z.array(restrictionSchema),
})
export type MeResponse = z.infer<typeof meResponseSchema>

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  time: z.string(),
})
export type HealthResponse = z.infer<typeof healthResponseSchema>
