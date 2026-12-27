import {
  ACTIVITY_LEVELS,
  ASSISTANT_ACTION_KINDS,
  ASSISTANT_ACTION_STATUSES,
  ASSISTANT_NOTICES,
  BODY_ZONES,
  DIFFICULTIES,
  EQUIPMENT,
  GOAL_CATEGORIES,
  GOAL_METRICS,
  GOAL_STATUSES,
  MEAL_TYPES,
  MODALITIES,
  MUSCLE_GROUPS,
  REMINDER_TYPES,
  RESTRICTION_SEVERITIES,
  RESTRICTION_SOURCES,
  RESTRICTION_TYPES,
  ROUTINE_BLOCKS,
  TRAINING_GOALS,
  type MeasurementKey,
} from '@pf/shared'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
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
export const routineBlock = pgEnum('routine_block', ROUTINE_BLOCKS)
export const goalCategory = pgEnum('goal_category', GOAL_CATEGORIES)
export const goalMetric = pgEnum('goal_metric', GOAL_METRICS)
export const goalStatus = pgEnum('goal_status', GOAL_STATUSES)
export const mealType = pgEnum('meal_type', MEAL_TYPES)
export const reminderType = pgEnum('reminder_type', REMINDER_TYPES)
export const aiRole = pgEnum('ai_role', ['user', 'assistant'])
export const aiNotice = pgEnum('ai_notice', ASSISTANT_NOTICES)
export const aiActionKind = pgEnum('ai_action_kind', ASSISTANT_ACTION_KINDS)
export const aiActionStatus = pgEnum('ai_action_status', ASSISTANT_ACTION_STATUSES)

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
  /** Versión aceptada de los términos y la política de privacidad (ver TERMS_VERSION). */
  termsVersion: text('terms_version'),
  termsAcceptedAt: timestamp('terms_accepted_at', { withTimezone: true, mode: 'string' }),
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

/**
 * Rutinas (RF-018). El contenido vive en las versiones, que nunca se modifican: cada cambio crea
 * una versión nueva (RF-025). Las rutinas se archivan en lugar de borrarse, para conservar las
 * sesiones que las usaron.
 */
export const routines = pgTable(
  'routines',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Rutina que el usuario está siguiendo: una sola por usuario. */
    isActive: boolean('is_active').notNull().default(false),
    /** Número de la versión vigente. */
    currentVersion: integer('current_version').notNull().default(1),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'string' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('routines_user_idx').on(t.userId),
    uniqueIndex('routines_one_active_idx')
      .on(t.userId)
      .where(sql`${t.isActive}`),
  ],
)

export const routineVersions = pgTable(
  'routine_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    routineId: uuid('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('routine_versions_number_idx').on(t.routineId, t.number)],
)

/** Días de una versión (RF-020). */
export const routineDays = pgTable(
  'routine_days',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    versionId: uuid('version_id')
      .notNull()
      .references(() => routineVersions.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull(),
    name: text('name').notNull(),
  },
  (t) => [uniqueIndex('routine_days_position_idx').on(t.versionId, t.position)],
)

/** Ejercicios planificados de un día (RF-021, RF-027). */
export const routineItems = pgTable(
  'routine_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dayId: uuid('day_id')
      .notNull()
      .references(() => routineDays.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull(),
    block: routineBlock('block').notNull().default('principal'),
    // Sin cascade: un ejercicio usado en una rutina se despublica, no se borra.
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id),
    sets: smallint('sets').notNull(),
    repsMin: smallint('reps_min'),
    repsMax: smallint('reps_max'),
    durationSeconds: integer('duration_seconds'),
    weightKg: numeric('weight_kg', { precision: 5, scale: 2, mode: 'number' }),
    restSeconds: smallint('rest_seconds').notNull(),
    notes: text('notes'),
  },
  (t) => [
    uniqueIndex('routine_items_position_idx').on(t.dayId, t.position),
    index('routine_items_exercise_idx').on(t.exerciseId),
    check(
      'routine_items_reps_or_time',
      sql`(${t.repsMin} is null) = (${t.repsMax} is null) and (${t.repsMin} is null) <> (${t.durationSeconds} is null)`,
    ),
  ],
)

/**
 * Sesiones terminadas (RF-028 a RF-037). El id lo genera el dispositivo: reenviar una sesión la
 * reemplaza en lugar de duplicarla. El día pertenece a una versión inmutable de la rutina, así que
 * siempre se sabe qué estaba planificado (RN-004, RN-005).
 */
export const workoutSessions = pgTable(
  'workout_sessions',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    routineDayId: uuid('routine_day_id')
      .notNull()
      .references(() => routineDays.id),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'string' }).notNull(),
    durationSeconds: integer('duration_seconds').notNull(),
    fatigue: smallint('fatigue'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('workout_sessions_user_idx').on(t.userId, t.startedAt),
    index('workout_sessions_day_idx').on(t.routineDayId),
    check('workout_sessions_fatigue', sql`${t.fatigue} between 1 and 10`),
  ],
)

export const sessionExercises = pgTable(
  'session_exercises',
  {
    id: uuid('id').primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => workoutSessions.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull(),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id),
    routineItemId: uuid('routine_item_id').references(() => routineItems.id),
    rpe: smallint('rpe'),
    /** Datos de salud: se borran al revocar el consentimiento. */
    pain: smallint('pain'),
    painZone: bodyZone('pain_zone'),
  },
  (t) => [
    uniqueIndex('session_exercises_position_idx').on(t.sessionId, t.position),
    index('session_exercises_exercise_idx').on(t.exerciseId),
    index('session_exercises_item_idx').on(t.routineItemId),
    check('session_exercises_rpe', sql`${t.rpe} between 1 and 10`),
    check('session_exercises_pain', sql`${t.pain} between 0 and 10`),
  ],
)

export const sessionSets = pgTable(
  'session_sets',
  {
    id: uuid('id').primaryKey(),
    sessionExerciseId: uuid('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull(),
    reps: smallint('reps'),
    durationSeconds: integer('duration_seconds'),
    weightKg: numeric('weight_kg', { precision: 5, scale: 2, mode: 'number' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (t) => [
    uniqueIndex('session_sets_position_idx').on(t.sessionExerciseId, t.position),
    check('session_sets_reps_or_time', sql`(${t.reps} is null) <> (${t.durationSeconds} is null)`),
  ],
)

const measure = (name: string) => numeric(name, { precision: 5, scale: 2, mode: 'number' })

/** Peso y medidas opcionales (RF-072), una fila por día. Son datos de salud: requieren consentimiento. */
export const bodyMeasurements = pgTable(
  'body_measurements',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    weightKg: measure('weight_kg'),
    waistCm: measure('waist_cm'),
    hipCm: measure('hip_cm'),
    chestCm: measure('chest_cm'),
    armCm: measure('arm_cm'),
    thighCm: measure('thigh_cm'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
)

/** Conversaciones con el asistente (RF-050). Borrarlas elimina también mensajes y propuestas. */
export const aiConversations = pgTable(
  'ai_conversations',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('ai_conversations_user_idx').on(t.userId, t.updatedAt)],
)

export const aiMessages = pgTable(
  'ai_messages',
  {
    id: uuid('id').primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => aiConversations.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    role: aiRole('role').notNull(),
    content: text('content').notNull(),
    notice: aiNotice('notice'),
    /** Fichas mostradas. Los conflictos se calculan al leer, con las restricciones de ese momento. */
    exerciseSlugs: jsonb('exercise_slugs').$type<string[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('ai_messages_position_idx').on(t.conversationId, t.position)],
)

/** Cambios propuestos por la IA. No se ejecutan hasta que el usuario confirma (RF-049, RN-005). */
export const aiPendingActions = pgTable(
  'ai_pending_actions',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    messageId: uuid('message_id')
      .notNull()
      .references(() => aiMessages.id, { onDelete: 'cascade' }),
    kind: aiActionKind('kind').notNull(),
    title: text('title').notNull(),
    changes: jsonb('changes').$type<string[]>().notNull(),
    payload: jsonb('payload').$type<unknown>().notNull(),
    status: aiActionStatus('status').notNull().default('pending'),
    routineId: uuid('routine_id').references(() => routines.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('ai_pending_actions_message_idx').on(t.messageId),
    index('ai_pending_actions_user_idx').on(t.userId),
    index('ai_pending_actions_routine_idx').on(t.routineId),
  ],
)

/** Mensajes enviados por día (UTC, como la cuota de Workers AI). */
export const aiUsageDaily = pgTable(
  'ai_usage_daily',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    messages: integer('messages').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
)

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' })
const goalValue = (name: string) => numeric(name, { precision: 8, scale: 2, mode: 'number' })

/** Objetivos y hábitos (RF-063 a RF-071). El avance automático se calcula al leer. */
export const goals = pgTable(
  'goals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    title: text('title').notNull(),
    category: goalCategory('category').notNull(),
    metric: goalMetric('metric').notNull(),
    unit: text('unit'),
    exerciseId: uuid('exercise_id').references(() => exercises.id),
    measurement: text('measurement').$type<MeasurementKey>(),
    startValue: goalValue('start_value').notNull(),
    targetValue: goalValue('target_value').notNull(),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    targetDate: date('target_date', { mode: 'string' }),
    milestones: jsonb('milestones').$type<number[]>().notNull().default([]),
    status: goalStatus('status').notNull().default('active'),
    /** Al cumplirlo o cancelarlo: los registros posteriores ya no cuentan. */
    closedAt: timestamp('closed_at', { withTimezone: true, mode: 'string' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('goals_user_idx').on(t.userId), index('goals_exercise_idx').on(t.exerciseId)],
)

/** Avances anotados a mano y días de hábito cumplidos: uno por día. */
export const goalEntries = pgTable(
  'goal_entries',
  {
    goalId: uuid('goal_id')
      .notNull()
      .references(() => goals.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    value: goalValue('value').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.goalId, t.date] })],
)

/** Comidas en texto libre (RF-053, RF-054). */
export const meals = pgTable(
  'meals',
  {
    id: uuid('id').primaryKey(),
    userId: userId(),
    date: date('date', { mode: 'string' }).notNull(),
    type: mealType('type').notNull(),
    description: text('description').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('meals_user_idx').on(t.userId, t.date)],
)

/** Agua por día (RF-058). */
export const waterLogs = pgTable(
  'water_logs',
  {
    userId: userId(),
    date: date('date', { mode: 'string' }).notNull(),
    ml: integer('ml').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
)

export const reminders = pgTable(
  'reminders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    type: reminderType('type').notNull(),
    title: text('title').notNull(),
    /** Hora de reloj "HH:MM" en la zona horaria del usuario. */
    time: text('time').notNull(),
    /** 1 = lunes … 7 = domingo. */
    days: jsonb('days').$type<number[]>().notNull(),
    enabled: boolean('enabled').notNull().default(true),
    /** Próximo aviso, ya calculado: el cron solo compara con la hora actual. */
    nextAt: timestamp('next_at', { withTimezone: true, mode: 'string' }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('reminders_user_idx').on(t.userId),
    index('reminders_due_idx')
      .on(t.nextAt)
      .where(sql`${t.enabled}`),
  ],
)

export const reminderSettings = pgTable('reminder_settings', {
  userId: userId().primaryKey(),
  timeZone: text('time_zone').notNull(),
  quietStart: text('quiet_start'),
  quietEnd: text('quiet_end'),
  pausedUntil: date('paused_until', { mode: 'string' }),
  updatedAt: updatedAt(),
})

/** Avisos recibidos (RF-090). El mantenimiento diario borra los viejos. */
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    url: text('url').notNull(),
    readAt: timestamp('read_at', { withTimezone: true, mode: 'string' }),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)],
)

/** Dispositivos con avisos push activados. */
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    endpoint: text('endpoint').primaryKey(),
    userId: userId(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('push_subscriptions_user_idx').on(t.userId)],
)

export type GoalRow = typeof goals.$inferSelect
export type ProfileRow = typeof profiles.$inferSelect
export type RestrictionRow = typeof userRestrictions.$inferSelect
export type ExerciseRow = typeof exercises.$inferSelect
export type RoutineRow = typeof routines.$inferSelect
export type RoutineItemRow = typeof routineItems.$inferSelect
