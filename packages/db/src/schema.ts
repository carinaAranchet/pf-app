import {
  ACTIVITY_LEVELS,
  BODY_ZONES,
  DIFFICULTIES,
  EQUIPMENT,
  MODALITIES,
  MUSCLE_GROUPS,
  RESTRICTION_SEVERITIES,
  RESTRICTION_SOURCES,
  RESTRICTION_TYPES,
  TRAINING_GOALS,
} from '@pf/shared'
import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

// Los valores de los enums salen de @pf/shared: una sola definición para frontend, API y base.
export const activityLevel = pgEnum('activity_level', ACTIVITY_LEVELS)
export const trainingGoal = pgEnum('training_goal', TRAINING_GOALS)
export const equipment = pgEnum('equipment', EQUIPMENT)
export const muscleGroup = pgEnum('muscle_group', MUSCLE_GROUPS)
export const difficulty = pgEnum('difficulty', DIFFICULTIES)
export const modality = pgEnum('modality', MODALITIES)
export const bodyZone = pgEnum('body_zone', BODY_ZONES)
export const restrictionType = pgEnum('restriction_type', RESTRICTION_TYPES)
export const restrictionSeverity = pgEnum('restriction_severity', RESTRICTION_SEVERITIES)
export const restrictionSource = pgEnum('restriction_source', RESTRICTION_SOURCES)

const createdAt = () =>
  timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow()
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow()

/**
 * Perfil del usuario (RF-002, RF-003). El id coincide con auth.users.id de Supabase.
 * La FK hacia auth.users, el trigger de alta y RLS están en drizzle/0001_auth_rls.sql.
 */
export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey(),
  displayName: text('display_name'),
  birthYear: integer('birth_year'),
  heightCm: numeric('height_cm', { precision: 5, scale: 1, mode: 'number' }),
  weightKg: numeric('weight_kg', { precision: 5, scale: 1, mode: 'number' }),
  activityLevel: activityLevel('activity_level'),
  trainingGoal: trainingGoal('training_goal'),
  daysPerWeek: smallint('days_per_week'),
  sessionMinutes: smallint('session_minutes'),
  healthDataConsentAt: timestamp('health_data_consent_at', { withTimezone: true, mode: 'string' }),
  onboardingCompletedAt: timestamp('onboarding_completed_at', {
    withTimezone: true,
    mode: 'string',
  }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** Equipamiento disponible (RF-005). */
export const userEquipment = pgTable(
  'user_equipment',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    equipment: equipment('equipment').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.equipment] })],
)

/** Lesiones y restricciones (RF-004). Requieren consentimiento de datos de salud. */
export const userRestrictions = pgTable(
  'user_restrictions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    bodyZone: bodyZone('body_zone').notNull(),
    type: restrictionType('type').notNull(),
    severity: restrictionSeverity('severity').notNull().default('moderada'),
    source: restrictionSource('source').notNull().default('autodeclarada'),
    notes: text('notes'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('user_restrictions_user_idx').on(t.userId)],
)

/** Catálogo de ejercicios (RF-008 a RF-013). Se carga con `pnpm db:seed`. */
export const exercises = pgTable(
  'exercises',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    primaryMuscle: muscleGroup('primary_muscle').notNull(),
    secondaryMuscles: muscleGroup('secondary_muscles').array().notNull().default([]),
    equipment: equipment('equipment').array().notNull().default([]),
    difficulty: difficulty('difficulty').notNull(),
    modality: modality('modality').notNull(),
    instructions: text('instructions').array().notNull().default([]),
    commonMistakes: text('common_mistakes').array().notNull().default([]),
    precautions: text('precautions').array().notNull().default([]),
    /** Clave del video/imagen en R2. Null mientras no haya material propio o con licencia (RN-006). */
    mediaKey: text('media_key'),
    mediaCredit: text('media_credit'),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('exercises_slug_idx').on(t.slug)],
)

/** Contraindicaciones del ejercicio, con la misma taxonomía que las restricciones (RF-017). */
export const exerciseContraindications = pgTable(
  'exercise_contraindications',
  {
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    bodyZone: bodyZone('body_zone').notNull(),
    type: restrictionType('type').notNull(),
  },
  (t) => [primaryKey({ columns: [t.exerciseId, t.bodyZone, t.type] })],
)

/** Ejercicios alternativos (RF-014). */
export const exerciseAlternatives = pgTable(
  'exercise_alternatives',
  {
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    alternativeId: uuid('alternative_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.exerciseId, t.alternativeId] })],
)

/** Favoritos (RF-015). */
export const userFavoriteExercises = pgTable(
  'user_favorite_exercises',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.exerciseId] })],
)

export type ProfileRow = typeof profiles.$inferSelect
export type RestrictionRow = typeof userRestrictions.$inferSelect
export type ExerciseRow = typeof exercises.$inferSelect
