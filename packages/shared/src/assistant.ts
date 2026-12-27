import { z } from 'zod'
import type { ExerciseSummary } from './catalog'

export const ASSISTANT_LIMITS = {
  messageLength: 1000,
  /** La cuota gratuita de Workers AI es de toda la cuenta: se reparte entre los usuarios. */
  messagesPerDay: 20,
} as const

/** POST /v1/assistant/chat. Los ids los genera el cliente: reintentar no duplica el mensaje. */
export const chatRequestSchema = z.object({
  conversationId: z.uuid(),
  messageId: z.uuid(),
  message: z.string().trim().min(1, 'Escribí un mensaje.').max(ASSISTANT_LIMITS.messageLength),
  /** Diferencia con UTC en minutos (Argentina: -180), para hablar de "hoy" en la hora del usuario. */
  utcOffset: z.number().int().min(-840).max(840),
})
export type ChatRequest = z.infer<typeof chatRequestSchema>

/** RF-052: aviso que agrega el backend cuando la consulta excede una recomendación general. */
export const ASSISTANT_NOTICES = ['emergency', 'professional'] as const
export type AssistantNotice = (typeof ASSISTANT_NOTICES)[number]

export const ASSISTANT_ACTION_KINDS = [
  'create_routine',
  'update_routine',
  'create_goal',
  'log_meal',
  'create_reminder',
] as const
export type AssistantActionKind = (typeof ASSISTANT_ACTION_KINDS)[number]

export const ASSISTANT_ACTION_STATUSES = ['pending', 'confirmed', 'discarded', 'expired'] as const
export type AssistantActionStatus = (typeof ASSISTANT_ACTION_STATUSES)[number]

/** Cambio propuesto por la IA. Solo se aplica si el usuario lo confirma (RF-049, RN-005). */
export interface AssistantAction {
  id: string
  kind: AssistantActionKind
  title: string
  changes: string[]
  status: AssistantActionStatus
  /** Rutina creada o modificada, si la propuesta era de rutinas. */
  routineId: string | null
}

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  notice: AssistantNotice | null
  /** Fichas del catálogo mencionadas en la respuesta (RF-043). */
  exercises: ExerciseSummary[]
  action: AssistantAction | null
}

export interface ConversationSummary {
  id: string
  title: string
  updatedAt: string
}

/** Eventos del chat, uno por mensaje SSE. */
export type ChatEvent =
  | { type: 'status'; text: string }
  | { type: 'delta'; text: string }
  /** Lo escrito hasta ahora era un paso intermedio: se descarta. */
  | { type: 'reset' }
  | { type: 'done'; message: AssistantMessage; remaining: number | null }
  | { type: 'error'; message: string }

/** Lee Server-Sent Events de a pedazos: un evento puede llegar partido en cualquier lugar. */
export class SseParser {
  private buffer = ''

  /** Devuelve el contenido (`data`) de los eventos que se completaron con este pedazo. */
  push(chunk: string): string[] {
    this.buffer += chunk
    const events = this.buffer.split(/\r?\n\r?\n/)
    this.buffer = events.pop()!
    return events.flatMap((event) => {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).replace(/^ /, ''))
      return data.length ? [data.join('\n')] : []
    })
  }
}
