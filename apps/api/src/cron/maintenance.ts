import { createDb } from '@pf/db'
import type { Bindings } from '../env'
import { deleteOldNotifications } from '../modules/reminders/repo'

const NOTIFICATIONS_DAYS = 60

/**
 * Tarea diaria: borra los avisos viejos. De paso, la consulta evita que Supabase pause el proyecto
 * por inactividad (plan Free).
 */
export async function runDailyMaintenance(env: Bindings): Promise<void> {
  const { db, close } = createDb(env.DATABASE_URL)
  try {
    const before = new Date(Date.now() - NOTIFICATIONS_DAYS * 24 * 60 * 60 * 1000)
    await deleteOldNotifications(db, before.toISOString())
    console.log('[cron] mantenimiento diario ok')
  } finally {
    await close()
  }
}
