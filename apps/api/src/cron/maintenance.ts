import { createDb } from '@pf/db'
import { sql } from 'drizzle-orm'
import type { Bindings } from '../env'

/**
 * Tarea diaria. Por ahora:
 * - Una consulta liviana para que Supabase no pause el proyecto por inactividad (plan Free).
 * Más adelante: limpieza de acciones pendientes vencidas, contadores de uso de IA, etc.
 */
export async function runDailyMaintenance(env: Bindings): Promise<void> {
  const { db, close } = createDb(env.DATABASE_URL)
  try {
    await db.execute(sql`select 1`)
    console.log('[cron] mantenimiento diario ok')
  } finally {
    await close()
  }
}
