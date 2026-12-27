import type { Db } from '@pf/db'
import {
  adherence,
  ASSISTANT_LIMITS,
  isHighPain,
  weeklyActivity,
  type AssistantAction,
  type AssistantMessage,
  type ChatEvent,
  type ChatRequest,
  type ConversationSummary,
  type CreateRoutineInput,
  type ExerciseSummary,
  type GoalInput,
  type MealInput,
  type ReminderInput,
  type UpdateRoutineInput,
} from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { localDay as toLocalDay, toIso } from '../../lib/dates'
import { safeError } from '../../lib/errors'
import * as catalog from '../catalog/service'
import * as goals from '../goals/service'
import * as nutrition from '../nutrition/service'
import * as profiles from '../profile/service'
import * as reminders from '../reminders/service'
import * as routines from '../routines/service'
import * as training from '../training/service'
import { runAgent } from './agent'
import { buildSystemPrompt, hideSlugs, mentionedExercises } from './prompt'
import type { Draft } from './proposals'
import { AiQuotaError, type AiProvider, type ModelMessage } from './provider'
import * as repo from './repo'
import { triage } from './safety'
import { createTools } from './tools'

const CONVERSATIONS_LIMIT = 50
const MESSAGES_LIMIT = 100
/** Mensajes anteriores que ve el modelo, y cuánto de cada uno: el contexto consume cuota. */
const CONTEXT_MESSAGES = 8
const CONTEXT_LENGTH = 800
const RECENT_SESSIONS = 8

const conversationNotFound = () =>
  new HTTPException(404, { message: 'No encontramos esa conversación.' })

type ActionRow = NonNullable<Awaited<ReturnType<typeof repo.findAction>>>
const toAction = (row: AssistantAction): AssistantAction => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  changes: row.changes,
  status: row.status,
  routineId: row.routineId,
})

function toMessages(rows: repo.MessageRow[], exercises: ExerciseSummary[]): AssistantMessage[] {
  return rows.map(({ message: m, action }) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    notice: m.notice,
    exercises: m.exerciseSlugs.flatMap((slug) => exercises.find((e) => e.slug === slug) ?? []),
    action: action && toAction(action),
  }))
}

export async function listConversations(db: Db, userId: string): Promise<ConversationSummary[]> {
  const rows = await repo.listConversations(db, userId, CONVERSATIONS_LIMIT)
  return rows.map((r) => ({ ...r, updatedAt: toIso(r.updatedAt) }))
}

export async function getConversation(db: Db, userId: string, id: string) {
  const conversation = await repo.findConversation(db, id)
  if (conversation?.userId !== userId) throw conversationNotFound()
  const rows = await repo.listMessages(db, id, MESSAGES_LIMIT)
  const exercises = rows.some((r) => r.message.exerciseSlugs.length)
    ? await catalog.listExercises(db, userId)
    : []
  return { id, title: conversation.title, messages: toMessages(rows, exercises) }
}

export async function deleteConversation(db: Db, userId: string, id: string) {
  if (!(await repo.deleteConversation(db, userId, id))) throw conversationNotFound()
}
export const deleteAllConversations = repo.deleteAllConversations

/**
 * Prepara la respuesta. Lo que falla acá (límite diario, conversación ajena) se informa con un
 * código HTTP; después, los errores viajan como eventos.
 */
export async function startChat(db: Db, userId: string, provider: AiProvider, input: ChatRequest) {
  const me = await profiles.getMe(db, { id: userId, email: null })
  const conversation = await repo.findConversation(db, input.conversationId)
  if (conversation && conversation.userId !== userId) throw conversationNotFound()
  const previous = conversation
    ? await repo.listMessages(db, input.conversationId, MESSAGES_LIMIT)
    : []

  // Reintento de un mensaje que sí se había respondido: se devuelve la misma respuesta.
  const asked = previous.findIndex((r) => r.message.id === input.messageId)
  if (asked >= 0) {
    const { messages } = await getConversation(db, userId, input.conversationId)
    const message = messages[asked + 1]!
    return (async function* (): AsyncGenerator<ChatEvent> {
      yield { type: 'done', message, remaining: null }
    })()
  }

  const { notice, reply } = triage(input.message)
  const usageDate = new Date().toISOString().slice(0, 10)
  let remaining: number | null = null
  if (!reply) {
    const used = await repo.reserveMessage(db, userId, usageDate, ASSISTANT_LIMITS.messagesPerDay)
    if (used === null) {
      throw new HTTPException(429, {
        message: `Llegaste a los ${ASSISTANT_LIMITS.messagesPerDay} mensajes de hoy. Mañana seguimos; el resto de la app funciona como siempre.`,
      })
    }
    remaining = ASSISTANT_LIMITS.messagesPerDay - used
  }

  async function* respond(): AsyncGenerator<ChatEvent> {
    let draft: Draft | null = null
    let exercises: ExerciseSummary[] = []
    let content = reply ?? ''
    if (!reply) {
      const context = await loadContext(db, userId, input.utcOffset, (d) => (draft = d))
      const messages: ModelMessage[] = [
        {
          role: 'system',
          content: buildSystemPrompt({
            today: context.today,
            profile: me.profile,
            equipment: me.equipment,
            restrictions: me.restrictions,
            routine: context.tools.routine,
            catalog: context.tools.catalog,
            painful: context.tools.painful,
            goals: context.goals,
          }),
        },
        ...previous.slice(-CONTEXT_MESSAGES).map(toModelMessage),
        { role: 'user', content: input.message },
      ]
      const answer = yield* runAgent(provider, messages, createTools(context.tools))
      content = hideSlugs(answer, context.tools.catalog)
      if (!content && draft) content = 'Te preparé esta propuesta. Revisala y confirmá si te sirve.'
      if (!content) throw new Error('El modelo no devolvió texto')
      exercises = mentionedExercises(content, context.tools.catalog)
    }

    const action = draft ? { id: crypto.randomUUID(), ...(draft as Draft) } : null
    const answer = { id: crypto.randomUUID(), content, notice }
    await repo.saveExchange(db, userId, {
      conversationId: input.conversationId,
      title: input.message.replace(/\s+/g, ' ').slice(0, 60),
      question: { id: input.messageId, content: input.message },
      answer: { ...answer, exerciseSlugs: exercises.map((e) => e.slug) },
      action,
    })
    yield {
      type: 'done',
      message: {
        ...answer,
        role: 'assistant',
        exercises,
        action: action && toAction({ ...action, status: 'pending', routineId: null }),
      },
      remaining,
    }
  }

  return (async function* (): AsyncGenerator<ChatEvent> {
    try {
      yield* respond()
    } catch (e) {
      console.error('[asistente]', safeError(e))
      if (!reply) await repo.releaseMessage(db, userId, usageDate)
      yield {
        type: 'error',
        message:
          e instanceof AiQuotaError
            ? 'El asistente ya respondió todo lo que podía por hoy. Vuelve a las 21 h (hora argentina); el resto de la app funciona como siempre.'
            : 'No pude responder. Probá de nuevo en un momento.',
      }
    }
  })()
}

function toModelMessage({ message, action }: repo.MessageRow): ModelMessage {
  const states = {
    pending: 'sin confirmar',
    confirmed: 'confirmada y aplicada',
    discarded: 'descartada por el usuario',
    expired: 'vencida, no se aplicó',
  }
  const proposal = action ? `\n[Propuesta "${action.title}": ${states[action.status]}]` : ''
  return { role: message.role, content: message.content.slice(0, CONTEXT_LENGTH) + proposal }
}

async function loadContext(
  db: Db,
  userId: string,
  utcOffset: number,
  propose: (draft: Draft) => void,
) {
  const localDay = (at: string | number) => toLocalDay(at, utcOffset)
  const today = localDay(Date.now())
  const [exercises, { equipment, profile }, list, last, goalList] = await Promise.all([
    catalog.listExercises(db, userId),
    profiles.getMe(db, { id: userId, email: null }),
    routines.listRoutines(db, userId),
    training.listLastPerformance(db, userId),
    goals.listGoals(db, userId, utcOffset),
  ])
  const active = list.find((r) => r.isActive)
  const routine = active ? await routines.getRoutine(db, userId, active.id) : null

  return {
    today,
    goals: goalList,
    tools: {
      today,
      catalog: exercises,
      equipment,
      painful: new Set(last.filter((l) => isHighPain(l.pain)).map((l) => l.exerciseId)),
      routine,
      localDay,
      propose,
      getExercise: (slug: string) => catalog.getExercise(db, userId, slug),
      getHistory: (id: string) => training.getExerciseHistory(db, userId, id, true),
      async getSessions() {
        const sessions = await training.listSessions(db, userId)
        if (!sessions.length) return { nota: 'Todavía no registró entrenamientos.' }
        const recent = sessions.slice(0, RECENT_SESSIONS)
        const effort = await repo.listEffort(
          db,
          recent.map((s) => s.id),
        )
        const days = sessions.map((s) => localDay(s.startedAt))
        const weeks = weeklyActivity(days, today, 12)
        const goal = profile.daysPerWeek
        return {
          hoy: today,
          diasEntrenadosEstaSemana: weeks.at(-1)?.days ?? 0,
          metaSemanal: goal,
          cumplimientoPromedioUltimas12SemanasPorciento: goal ? adherence(weeks, goal) : null,
          ultimosEntrenamientos: recent.map((s) => {
            const entries = effort.filter((e) => e.sessionId === s.id)
            const rpes = entries.flatMap((e) => e.rpe ?? [])
            return {
              fecha: localDay(s.startedAt),
              dia: s.dayName,
              minutos: Math.round(s.durationSeconds / 60),
              series: s.setCount,
              volumenKg: Math.round(s.volumeKg),
              fatiga: entries[0]?.fatigue ?? null,
              esfuerzoMaximo: rpes.length ? Math.max(...rpes) : null,
              dolor: entries
                .filter((e) => e.pain)
                .map((e) => ({ ejercicio: e.exercise, nivel: e.pain })),
            }
          }),
        }
      },
    },
  }
}

/** Ejecuta una propuesta confirmada por el usuario (RF-049, RN-005). */
export async function confirmAction(db: Db, userId: string, id: string): Promise<AssistantAction> {
  const action = await repo.moveAction(db, userId, id, 'pending', 'confirmed')
  if (!action) return alreadyResolved(db, userId, id)
  try {
    const routineId = await execute(db, userId, action)
    return toAction((await repo.moveAction(db, userId, id, 'confirmed', 'confirmed', routineId))!)
  } catch (e) {
    // Si la rutina cambió o ya no existe, no tiene sentido reintentar. Un error de red, sí.
    const rejected = e instanceof HTTPException && e.status < 500
    await repo.moveAction(db, userId, id, 'confirmed', rejected ? 'expired' : 'pending')
    if (e instanceof HTTPException && e.status === 409) {
      throw new HTTPException(409, { message: `${e.message} Pedile al asistente otra propuesta.` })
    }
    throw e
  }
}

export async function discardAction(db: Db, userId: string, id: string): Promise<AssistantAction> {
  const action = await repo.moveAction(db, userId, id, 'pending', 'discarded')
  return action ? toAction(action) : alreadyResolved(db, userId, id)
}

async function alreadyResolved(db: Db, userId: string, id: string): Promise<AssistantAction> {
  const action = await repo.findAction(db, userId, id)
  if (!action) throw new HTTPException(404, { message: 'No encontramos esa propuesta.' })
  return toAction(action)
}

/** Aplica la propuesta. Devuelve la rutina afectada, si la hay. */
async function execute(db: Db, userId: string, action: ActionRow): Promise<string | null> {
  switch (action.kind) {
    case 'create_goal':
      await goals.createGoal(db, userId, action.payload as GoalInput)
      return null
    case 'log_meal':
      // Con el id de la propuesta, repetir la confirmación no anota la comida dos veces.
      await nutrition.saveMeal(db, userId, action.id, action.payload as MealInput)
      return null
    case 'create_reminder':
      await reminders.createReminder(db, userId, action.payload as ReminderInput)
      return null
  }
  if (action.kind === 'create_routine') {
    const input = action.payload as CreateRoutineInput
    await assertCompatible(db, userId, input.days)
    return (await routines.createRoutine(db, userId, input)).id
  }
  const { routineId, input } = action.payload as { routineId: string; input: UpdateRoutineInput }
  const current = await routines.getRoutine(db, userId, routineId)
  if (current.currentVersion !== input.baseVersion) {
    throw new HTTPException(409, { message: 'La rutina cambió después de esta propuesta.' })
  }
  const used = new Set(current.days.flatMap((d) => d.items.map((i) => i.exerciseId)))
  await assertCompatible(db, userId, input.days, used)
  await routines.updateRoutine(db, userId, routineId, input)
  return routineId
}

/** Las restricciones pudieron cambiar entre la propuesta y la confirmación (RN-001). */
async function assertCompatible(
  db: Db,
  userId: string,
  days: CreateRoutineInput['days'],
  alreadyUsed: ReadonlySet<string> = new Set(),
) {
  const added = days
    .flatMap((d) => d.items.map((i) => i.exerciseId))
    .filter((id) => !alreadyUsed.has(id))
  const summaries = await catalog.getExerciseSummaries(db, userId, added)
  const conflict = [...summaries.values()].find((e) => e.conflicts.length)
  if (conflict) {
    throw new HTTPException(409, {
      message: `${conflict.name} ya no es compatible con tus restricciones.`,
    })
  }
}
