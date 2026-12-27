import {
  notifications,
  pushSubscriptions,
  reminders,
  reminderSettings,
  workoutSessions,
  type Db,
  type Tx,
} from '@pf/db'
import type { PushSubscriptionInput, ReminderInput, ReminderSettings } from '@pf/shared'
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, lte, sql } from 'drizzle-orm'

const DEVICES_PER_USER = 10

type Conn = Db | Tx
const owned = (userId: string, id: string) =>
  and(eq(reminders.id, id), eq(reminders.userId, userId))

export async function listReminders(db: Db, userId: string) {
  return db
    .select()
    .from(reminders)
    .where(eq(reminders.userId, userId))
    .orderBy(asc(reminders.time), asc(reminders.createdAt))
}

export async function countReminders(db: Db, userId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(reminders).where(eq(reminders.userId, userId))
  return row!.n
}

export async function insertReminder(
  db: Db,
  userId: string,
  input: ReminderInput,
  nextAt: string,
): Promise<string> {
  const [row] = await db
    .insert(reminders)
    .values({ ...input, userId, nextAt })
    .returning({ id: reminders.id })
  return row!.id
}

export async function updateReminder(
  db: Db,
  userId: string,
  id: string,
  input: ReminderInput,
  nextAt: string,
): Promise<boolean> {
  const rows = await db
    .update(reminders)
    .set({ ...input, nextAt })
    .where(owned(userId, id))
    .returning({ id: reminders.id })
  return rows.length > 0
}

export async function deleteReminder(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db.delete(reminders).where(owned(userId, id)).returning({ id: reminders.id })
  return rows.length > 0
}

const settingsColumns = {
  timeZone: reminderSettings.timeZone,
  quietStart: reminderSettings.quietStart,
  quietEnd: reminderSettings.quietEnd,
  pausedUntil: reminderSettings.pausedUntil,
}

export async function findSettings(
  db: Conn,
  userId: string,
): Promise<ReminderSettings | undefined> {
  const [row] = await db
    .select(settingsColumns)
    .from(reminderSettings)
    .where(eq(reminderSettings.userId, userId))
  return row
}

/** Guarda la configuración y recalcula los avisos, que dependen de la zona horaria. */
export async function saveSettings(
  db: Db,
  userId: string,
  settings: ReminderSettings,
  next: { id: string; nextAt: string }[],
) {
  await db.transaction(async (tx) => {
    await tx
      .insert(reminderSettings)
      .values({ userId, ...settings })
      .onConflictDoUpdate({ target: reminderSettings.userId, set: settings })
    for (const { id, nextAt } of next) {
      await tx.update(reminders).set({ nextAt }).where(owned(userId, id))
    }
  })
}

/** Avisos vencidos. `skip locked` evita que dos ejecuciones simultáneas manden el mismo. */
export async function claimDue(tx: Tx, now: string, limit: number) {
  return tx
    .select()
    .from(reminders)
    .where(and(eq(reminders.enabled, true), lte(reminders.nextAt, now)))
    .orderBy(asc(reminders.nextAt))
    .limit(limit)
    .for('update', { skipLocked: true })
}

export async function setNext(tx: Tx, id: string, nextAt: string) {
  await tx.update(reminders).set({ nextAt }).where(eq(reminders.id, id))
}

export async function trainedSince(db: Conn, userId: string, since: string): Promise<boolean> {
  const rows = await db
    .select({ id: workoutSessions.id })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), gte(workoutSessions.startedAt, since)))
    .limit(1)
  return rows.length > 0
}

export async function insertNotification(
  tx: Tx,
  userId: string,
  notification: { title: string; body: string; url: string },
) {
  await tx.insert(notifications).values({ userId, ...notification })
}

export async function listNotifications(db: Db, userId: string, limit: number) {
  return db
    .select({
      id: notifications.id,
      title: notifications.title,
      body: notifications.body,
      url: notifications.url,
      createdAt: notifications.createdAt,
      readAt: notifications.readAt,
    })
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit)
}

export async function markRead(db: Db, userId: string) {
  await db
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
}

export async function deleteOldNotifications(db: Db, before: string) {
  await db.delete(notifications).where(lt(notifications.createdAt, before))
}

/** El mismo dispositivo puede pasar a otra cuenta: la suscripción queda para la última. */
export async function saveSubscription(db: Db, userId: string, input: PushSubscriptionInput) {
  const row = { userId, p256dh: input.keys.p256dh, auth: input.keys.auth }
  await db
    .insert(pushSubscriptions)
    .values({ endpoint: input.endpoint, ...row })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: row })
  // Quedan los más nuevos: sin tope, una sola cuenta podría acaparar los envíos del cron.
  const old = db
    .select({ endpoint: pushSubscriptions.endpoint })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId))
    .orderBy(desc(pushSubscriptions.createdAt))
    .offset(DEVICES_PER_USER)
  await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, old))
}

export async function deleteSubscription(db: Db, userId: string, endpoint: string) {
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, userId)))
}

export async function forgetSubscriptions(db: Db, endpoints: string[]) {
  if (endpoints.length === 0) return
  await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, endpoints))
}

export async function listSubscriptions(db: Db, userIds: string[]) {
  if (userIds.length === 0) return []
  return db
    .select()
    .from(pushSubscriptions)
    .where(inArray(pushSubscriptions.userId, userIds))
    .orderBy(desc(pushSubscriptions.createdAt))
}
