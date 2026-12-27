import { createDb } from '@pf/db'
import type { Bindings } from '../env'
import { sendDueReminders, vapidFrom } from '../modules/reminders/service'

export async function runReminders(env: Bindings): Promise<void> {
  const { db, close } = createDb(env.DATABASE_URL)
  try {
    const result = await sendDueReminders(db, vapidFrom(env))
    if (result.notified) console.log('[cron] recordatorios', result)
  } finally {
    await close()
  }
}
