import type { Db } from '@pf/db'
import {
  DEFAULT_TIME_ZONE,
  isQuiet,
  localTime,
  nextOccurrence,
  REMINDER_LIMITS,
  REMINDER_MESSAGES,
  zonedTime,
  type AppNotification,
  type PushSubscriptionInput,
  type PushTestResult,
  type ReminderInput,
  type ReminderSettings,
  type RemindersResponse,
} from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { toIso } from '../../lib/dates'
import type { Bindings } from '../../env'
import { isPushEndpoint, publicKeyOf, sendPush, vapidHeader } from '../../lib/web-push'
import * as repo from './repo'

const NOTIFICATIONS_LIMIT = 50
/** Por ejecución: el plan gratis permite 50 pedidos externos y 10 ms de CPU. El resto sale en la siguiente. */
const REMINDERS_PER_RUN = 20
const PUSHES_PER_RUN = 25
/** Si el cron estuvo caído, un recordatorio de hace horas ya no sirve. */
const MAX_DELAY_MS = 60 * 60 * 1000

const DEFAULT_SETTINGS: ReminderSettings = {
  timeZone: DEFAULT_TIME_ZONE,
  quietStart: null,
  quietEnd: null,
  pausedUntil: null,
}
const notFound = () => new HTTPException(404, { message: 'No encontramos ese recordatorio.' })

const getSettings = async (db: Db, userId: string) =>
  (await repo.findSettings(db, userId)) ?? DEFAULT_SETTINGS

export async function getReminders(
  db: Db,
  userId: string,
  vapidKey: string | undefined,
): Promise<RemindersResponse> {
  const [rows, settings] = await Promise.all([
    repo.listReminders(db, userId),
    getSettings(db, userId),
  ])
  return {
    reminders: rows.map(({ id, type, title, time, days, enabled }) => ({
      id,
      type,
      title,
      time,
      days,
      enabled,
    })),
    settings,
    pushKey: vapidKey ? publicKeyOf(vapidKey) : null,
  }
}

const nextFor = (input: Pick<ReminderInput, 'days' | 'time'>, timeZone: string, now = new Date()) =>
  nextOccurrence(input, timeZone, now).toISOString()

export async function createReminder(
  db: Db,
  userId: string,
  input: ReminderInput,
): Promise<string> {
  if ((await repo.countReminders(db, userId)) >= REMINDER_LIMITS.count) {
    throw new HTTPException(409, {
      message: `Podés tener hasta ${REMINDER_LIMITS.count} recordatorios. Borrá alguno.`,
    })
  }
  const { timeZone } = await getSettings(db, userId)
  return repo.insertReminder(db, userId, input, nextFor(input, timeZone))
}

export async function updateReminder(db: Db, userId: string, id: string, input: ReminderInput) {
  const { timeZone } = await getSettings(db, userId)
  if (!(await repo.updateReminder(db, userId, id, input, nextFor(input, timeZone)))) {
    throw notFound()
  }
}

export async function deleteReminder(db: Db, userId: string, id: string) {
  if (!(await repo.deleteReminder(db, userId, id))) throw notFound()
}

export async function saveSettings(db: Db, userId: string, settings: ReminderSettings) {
  const rows = await repo.listReminders(db, userId)
  await repo.saveSettings(
    db,
    userId,
    settings,
    rows.map((r) => ({ id: r.id, nextAt: nextFor(r, settings.timeZone) })),
  )
}

export async function listNotifications(db: Db, userId: string): Promise<AppNotification[]> {
  const rows = await repo.listNotifications(db, userId, NOTIFICATIONS_LIMIT)
  return rows.map((n) => ({
    ...n,
    createdAt: toIso(n.createdAt),
    readAt: n.readAt && toIso(n.readAt),
  }))
}
export const markRead = repo.markRead

export async function subscribe(db: Db, userId: string, input: PushSubscriptionInput) {
  if (!isPushEndpoint(input.endpoint)) {
    throw new HTTPException(400, { message: 'Este navegador no es compatible con los avisos.' })
  }
  await repo.saveSubscription(db, userId, input)
}
export const unsubscribe = repo.deleteSubscription

/** Los servicios push piden un contacto: se usa la dirección pública de la app. */
export function vapidFrom(env: Pick<Bindings, 'ALLOWED_ORIGINS' | 'VAPID_PRIVATE_KEY'>) {
  const subject = env.ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .find((o) => o.startsWith('https://'))
  return env.VAPID_PRIVATE_KEY && subject ? { privateKey: env.VAPID_PRIVATE_KEY, subject } : null
}

/** Manda un aviso de prueba a uno de los dispositivos del usuario y cuenta cómo salió. */
export async function sendTest(
  db: Db,
  userId: string,
  endpoint: string,
  vapid: ReturnType<typeof vapidFrom>,
): Promise<PushTestResult> {
  const device = (await repo.listSubscriptions(db, [userId])).find((d) => d.endpoint === endpoint)
  if (!device) return 'gone'
  if (!vapid) return 'error'
  const message = { title: 'Aviso de prueba', body: 'Así te van a llegar los recordatorios.' }
  const result = await sendPush(
    { endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
    JSON.stringify({ ...message, url: '/recordatorios' }),
    await vapidHeader(endpoint, vapid.privateKey, vapid.subject),
  )
  if (result === 'gone') await repo.forgetSubscriptions(db, [endpoint])
  return result
}

/**
 * Tarea del cron: registra los avisos que vencieron y los manda a los dispositivos. Primero se
 * guardan y se programa el siguiente; si después falla el envío, el aviso igual queda en la app.
 */
export async function sendDueReminders(
  db: Db,
  vapid: { privateKey: string; subject: string } | null,
  now = new Date(),
): Promise<{ notified: number; pushed: number }> {
  const due = await db.transaction(async (tx) => {
    const rows = await repo.claimDue(tx, now.toISOString(), REMINDERS_PER_RUN)
    const notified: { userId: string; title: string; body: string; url: string }[] = []
    for (const reminder of rows) {
      const { userId } = reminder
      const settings = (await repo.findSettings(tx, userId)) ?? DEFAULT_SETTINGS
      const { timeZone } = settings
      await repo.setNext(tx, reminder.id, nextFor(reminder, timeZone, now))

      const { day } = localTime(now, timeZone)
      const skip =
        now.getTime() - Date.parse(reminder.nextAt) > MAX_DELAY_MS ||
        (settings.pausedUntil !== null && day <= settings.pausedUntil) ||
        isQuiet(reminder.time, settings.quietStart, settings.quietEnd) ||
        // Si ya entrenó hoy, no hace falta recordárselo.
        (reminder.type === 'entrenamiento' &&
          (await repo.trainedSince(tx, userId, zonedTime(day, '00:00', timeZone).toISOString())))
      if (skip) continue
      const message = { title: reminder.title, ...REMINDER_MESSAGES[reminder.type] }
      await repo.insertNotification(tx, userId, message)
      notified.push({ userId, ...message })
    }
    return notified
  })
  if (!vapid || due.length === 0) return { notified: due.length, pushed: 0 }

  const devices = await repo.listSubscriptions(db, [...new Set(due.map((n) => n.userId))])
  const pushes = due
    .flatMap(({ userId, ...message }) =>
      devices.filter((d) => d.userId === userId).map((device) => ({ device, message })),
    )
    .slice(0, PUSHES_PER_RUN)
  // La firma vale para todo el servicio push: se hace una por servicio, no una por aviso.
  const signatures = new Map<string, Promise<string>>()
  const results = await Promise.all(
    pushes.map(async ({ device, message }) => {
      const { origin } = new URL(device.endpoint)
      const signature =
        signatures.get(origin) ?? vapidHeader(device.endpoint, vapid.privateKey, vapid.subject)
      signatures.set(origin, signature)
      const keys = { p256dh: device.p256dh, auth: device.auth }
      const result = await sendPush(
        { endpoint: device.endpoint, keys },
        JSON.stringify(message),
        await signature,
      )
      return { endpoint: device.endpoint, result }
    }),
  )
  await repo.forgetSubscriptions(
    db,
    results.filter((r) => r.result === 'gone').map((r) => r.endpoint),
  )
  return { notified: due.length, pushed: results.filter((r) => r.result === 'ok').length }
}
