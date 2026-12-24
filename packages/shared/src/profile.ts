import { z } from 'zod'

export const ACTIVITY_LEVELS = ['sedentario', 'ligero', 'moderado', 'alto'] as const

export const profileSchema = z.object({
  id: z.uuid(),
  displayName: z.string().nullable(),
  birthYear: z.number().int().nullable(),
  heightCm: z.number().nullable(),
  weightKg: z.number().nullable(),
  activityLevel: z.enum(ACTIVITY_LEVELS).nullable(),
  healthDataConsentAt: z.string().nullable(),
  onboardingCompletedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export type Profile = z.infer<typeof profileSchema>

export const meResponseSchema = z.object({
  user: z.object({ id: z.uuid(), email: z.string().nullable() }),
  profile: profileSchema,
})

export type MeResponse = z.infer<typeof meResponseSchema>

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  time: z.string(),
})

export type HealthResponse = z.infer<typeof healthResponseSchema>
