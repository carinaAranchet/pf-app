import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

export * as schema from './schema'
export {
  exerciseAlternatives,
  exerciseContraindications,
  exercises,
  profiles,
  userEquipment,
  userFavoriteExercises,
  userRestrictions,
  type ExerciseRow,
  type ProfileRow,
  type RestrictionRow,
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
