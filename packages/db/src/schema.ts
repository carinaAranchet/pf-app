import { integer, numeric, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const activityLevel = pgEnum('activity_level', ['sedentario', 'ligero', 'moderado', 'alto'])

/**
 * Perfil del usuario (RF-002). El id coincide con auth.users.id de Supabase.
 * La FK hacia auth.users, el trigger que crea el perfil al registrarse y RLS
 * se definen en la migración SQL personalizada (drizzle/0001_*).
 */
export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey(),
  displayName: text('display_name'),
  birthYear: integer('birth_year'),
  heightCm: numeric('height_cm', { precision: 5, scale: 1, mode: 'number' }),
  weightKg: numeric('weight_kg', { precision: 5, scale: 1, mode: 'number' }),
  activityLevel: activityLevel('activity_level'),
  healthDataConsentAt: timestamp('health_data_consent_at', { withTimezone: true, mode: 'string' }),
  onboardingCompletedAt: timestamp('onboarding_completed_at', {
    withTimezone: true,
    mode: 'string',
  }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
})

export type ProfileRow = typeof profiles.$inferSelect
