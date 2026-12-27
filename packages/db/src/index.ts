import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

export * as schema from './schema'
export {
  aiConversations,
  aiMessages,
  aiPendingActions,
  aiUsageDaily,
  bodyMeasurements,
  exerciseAlternatives,
  exerciseContraindications,
  exercises,
  goalEntries,
  goals,
  meals,
  notifications,
  profiles,
  pushSubscriptions,
  reminders,
  reminderSettings,
  routineDays,
  routineItems,
  routines,
  routineVersions,
  sessionExercises,
  sessionSets,
  userEquipment,
  userFavoriteExercises,
  userRestrictions,
  waterLogs,
  workoutSessions,
  type ExerciseRow,
  type GoalRow,
  type ProfileRow,
  type RestrictionRow,
  type RoutineItemRow,
  type RoutineRow,
} from './schema'

/**
 * Crea un cliente por request. En Workers no se reutilizan conexiones entre requests,
 * así que hay que cerrar con `close()` (idealmente dentro de ctx.waitUntil).
 * `prepare: false` es obligatorio con el Transaction pooler de Supabase.
 */
export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl, { prepare: false, max: 1, fetch_types: false })
  const db = drizzle(client, { schema })
  return { db, close: () => client.end({ timeout: 5 }) }
}

export type Db = ReturnType<typeof createDb>['db']
/** La conexión dentro de `db.transaction(...)`. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
