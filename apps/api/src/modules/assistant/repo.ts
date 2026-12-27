import {
  aiConversations,
  aiMessages,
  aiPendingActions,
  aiUsageDaily,
  exercises,
  sessionExercises,
  workoutSessions,
  type Db,
} from '@pf/db'
import type { AssistantActionStatus, AssistantNotice } from '@pf/shared'
import { and, asc, desc, eq, inArray, lt, sql } from 'drizzle-orm'
import type { Draft } from './proposals'

export async function listConversations(db: Db, userId: string, limit: number) {
  return db
    .select({
      id: aiConversations.id,
      title: aiConversations.title,
      updatedAt: aiConversations.updatedAt,
    })
    .from(aiConversations)
    .where(eq(aiConversations.userId, userId))
    .orderBy(desc(aiConversations.updatedAt))
    .limit(limit)
}

export async function findConversation(db: Db, id: string) {
  const [row] = await db.select().from(aiConversations).where(eq(aiConversations.id, id)).limit(1)
  return row
}

export type MessageRow = Awaited<ReturnType<typeof listMessages>>[number]

/** Últimos mensajes de la conversación, del más viejo al más nuevo, con su propuesta. */
export async function listMessages(db: Db, conversationId: string, limit: number) {
  const rows = await db
    .select({ message: aiMessages, action: aiPendingActions })
    .from(aiMessages)
    .leftJoin(aiPendingActions, eq(aiPendingActions.messageId, aiMessages.id))
    .where(eq(aiMessages.conversationId, conversationId))
    .orderBy(desc(aiMessages.position))
    .limit(limit)
  return rows.reverse()
}

export interface Exchange {
  conversationId: string
  title: string
  question: { id: string; content: string }
  answer: {
    id: string
    content: string
    notice: AssistantNotice | null
    exerciseSlugs: string[]
  }
  action: ({ id: string } & Draft) | null
}

/** Guarda la pregunta y la respuesta juntas. Si la pregunta ya estaba guardada, no hace nada. */
export async function saveExchange(db: Db, userId: string, x: Exchange) {
  const { conversationId } = x
  await db.transaction(async (tx) => {
    await tx
      .insert(aiConversations)
      .values({ id: conversationId, userId, title: x.title })
      .onConflictDoNothing()
    // Actualiza la fecha y bloquea la conversación, para numerar los mensajes en orden.
    const owned = await tx
      .update(aiConversations)
      .set({ updatedAt: sql`now()` })
      .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, userId)))
      .returning({ id: aiConversations.id })
    if (owned.length === 0) return
    const [last] = await tx
      .select({ position: sql<number>`coalesce(max(${aiMessages.position}), -1)`.mapWith(Number) })
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
    const position = last!.position + 1
    const inserted = await tx
      .insert(aiMessages)
      .values({ ...x.question, conversationId, position, role: 'user' })
      .onConflictDoNothing({ target: aiMessages.id })
      .returning({ id: aiMessages.id })
    if (inserted.length === 0) return
    await tx
      .insert(aiMessages)
      .values({ ...x.answer, conversationId, position: position + 1, role: 'assistant' })
    if (x.action) {
      await tx.insert(aiPendingActions).values({ ...x.action, userId, messageId: x.answer.id })
    }
  })
}

export async function deleteConversation(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(aiConversations)
    .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, userId)))
    .returning({ id: aiConversations.id })
  return rows.length > 0
}

export async function deleteAllConversations(db: Db, userId: string) {
  await db.delete(aiConversations).where(eq(aiConversations.userId, userId))
}

/** Suma un mensaje al día. Devuelve cuántos lleva, o null si ya llegó al límite. */
export async function reserveMessage(
  db: Db,
  userId: string,
  date: string,
  limit: number,
): Promise<number | null> {
  const [row] = await db
    .insert(aiUsageDaily)
    .values({ userId, date, messages: 1 })
    .onConflictDoUpdate({
      target: [aiUsageDaily.userId, aiUsageDaily.date],
      set: { messages: sql`${aiUsageDaily.messages} + 1` },
      setWhere: lt(aiUsageDaily.messages, limit),
    })
    .returning({ messages: aiUsageDaily.messages })
  return row?.messages ?? null
}

/** Devuelve el mensaje si no se pudo responder. */
export async function releaseMessage(db: Db, userId: string, date: string) {
  await db
    .update(aiUsageDaily)
    .set({ messages: sql`greatest(${aiUsageDaily.messages} - 1, 0)` })
    .where(and(eq(aiUsageDaily.userId, userId), eq(aiUsageDaily.date, date)))
}

/** Cambia el estado solo si seguía en `from`: dos toques seguidos no ejecutan dos veces. */
export async function moveAction(
  db: Db,
  userId: string,
  id: string,
  from: AssistantActionStatus,
  to: AssistantActionStatus,
  routineId: string | null = null,
) {
  const [row] = await db
    .update(aiPendingActions)
    .set({ status: to, routineId })
    .where(
      and(
        eq(aiPendingActions.id, id),
        eq(aiPendingActions.userId, userId),
        eq(aiPendingActions.status, from),
      ),
    )
    .returning()
  return row
}

export async function findAction(db: Db, userId: string, id: string) {
  const [row] = await db
    .select()
    .from(aiPendingActions)
    .where(and(eq(aiPendingActions.id, id), eq(aiPendingActions.userId, userId)))
    .limit(1)
  return row
}

/** Fatiga, esfuerzo y dolor anotados en esas sesiones, para hablar de recuperación (RF-048). */
export async function listEffort(db: Db, sessionIds: string[]) {
  if (sessionIds.length === 0) return []
  return db
    .select({
      sessionId: workoutSessions.id,
      fatigue: workoutSessions.fatigue,
      exercise: exercises.name,
      rpe: sessionExercises.rpe,
      pain: sessionExercises.pain,
    })
    .from(workoutSessions)
    .innerJoin(sessionExercises, eq(sessionExercises.sessionId, workoutSessions.id))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(inArray(workoutSessions.id, sessionIds))
    .orderBy(asc(sessionExercises.position))
}
