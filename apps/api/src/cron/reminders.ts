import { createDb } from '@pf/db'
import type { Bindings } from '../env'
import { sendDueReminders } from '../modules/reminders/service'

export async function runReminders(env: Bindings): Promise<void> {
  const { db, close } = createDb(env.DATABASE_URL)
  try {
    // Los servicios push piden un contacto: se usa la dirección pública de la app.
    const subject = env.ALLOWED_ORIGINS.split(',')
      .map((o) => o.trim())
      .find((o) => o.startsWith('https://'))
    const vapid =
      env.VAPID_PRIVATE_KEY && subject ? { privateKey: env.VAPID_PRIVATE_KEY, subject } : null
    const result = await sendDueReminders(db, vapid)
    if (result.notified) console.log('[cron] recordatorios', result)
  } finally {
    await close()
  }
}
