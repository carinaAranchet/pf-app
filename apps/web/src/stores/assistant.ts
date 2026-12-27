import type {
  AssistantAction,
  AssistantMessage,
  ChatEvent,
  ChatRequest,
  ConversationSummary,
} from '@pf/shared'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api, ApiError, apiStream } from '@/lib/api'
import { useRoutinesStore } from './routines'

const CONVERSATIONS = '/v1/assistant/conversations'
const errorText = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Algo salió mal. Probá de nuevo.'

/** Conversación abierta con el asistente. Sigue recibiendo la respuesta aunque cambie de pantalla. */
export const useAssistantStore = defineStore('assistant', () => {
  const conversationId = ref<string>(crypto.randomUUID())
  const messages = ref<AssistantMessage[]>([])
  const sending = ref(false)
  /** Respuesta que se está escribiendo. */
  const partial = ref('')
  const status = ref('')
  const error = ref('')
  const remaining = ref<number | null>(null)

  /** Mensaje que no se pudo enviar: al reintentarlo igual, conserva su id para no duplicarlo. */
  let failed: { id: string; text: string } | null = null

  function start(id: string = crypto.randomUUID(), history: AssistantMessage[] = []) {
    conversationId.value = id
    messages.value = history
    sending.value = false
    partial.value = status.value = error.value = ''
    failed = null
  }

  async function open(id: string) {
    if (id === conversationId.value) return
    start(id)
    const conversation = await api<{ messages: AssistantMessage[] }>(`${CONVERSATIONS}/${id}`)
    if (conversationId.value === id) messages.value = conversation.messages
  }

  /** Envía un mensaje. Devuelve false si no se pudo, para que la pantalla conserve el texto. */
  async function send(text: string): Promise<boolean> {
    if (sending.value) return false
    const id = conversationId.value
    const messageId = failed?.text === text ? failed.id : crypto.randomUUID()
    failed = null
    messages.value.push({
      id: messageId,
      role: 'user',
      content: text,
      notice: null,
      exercises: [],
      action: null,
    })
    sending.value = true
    partial.value = status.value = error.value = ''

    const body: ChatRequest = {
      conversationId: id,
      messageId,
      message: text,
      utcOffset: -new Date().getTimezoneOffset() || 0,
    }
    let answered = false
    try {
      await apiStream<ChatEvent>('/v1/assistant/chat', body, (event) => {
        if (conversationId.value !== id) return // abrió otra conversación mientras tanto
        switch (event.type) {
          case 'status':
            status.value = event.text
            break
          case 'delta':
            status.value = ''
            partial.value += event.text
            break
          case 'reset':
            partial.value = ''
            break
          case 'done':
            answered = true
            messages.value.push(event.message)
            remaining.value = event.remaining
            break
          case 'error':
            throw new ApiError(500, event.message)
        }
      })
      if (!answered && conversationId.value === id) {
        throw new ApiError(0, 'Se cortó la conexión. Probá de nuevo.')
      }
      return true
    } catch (e) {
      if (conversationId.value !== id) return true
      error.value = errorText(e)
      messages.value = messages.value.filter((m) => m.id !== messageId)
      failed = { id: messageId, text }
      return false
    } finally {
      if (conversationId.value === id) {
        sending.value = false
        partial.value = status.value = ''
      }
    }
  }

  /** Aplica o descarta una propuesta. */
  async function resolve(action: AssistantAction, decision: 'confirm' | 'discard') {
    const update = (next: AssistantAction) => {
      messages.value = messages.value.map((m) =>
        m.action?.id === next.id ? { ...m, action: next } : m,
      )
    }
    try {
      const next = await api<AssistantAction>(`/v1/assistant/actions/${action.id}/${decision}`, {
        method: 'POST',
      })
      update(next)
      if (next.routineId) {
        const routines = useRoutinesStore()
        // Refresca la rutina; si falla, se actualiza sola al abrirla.
        void Promise.all([routines.load(), routines.loadDetail(next.routineId)]).catch(() => {})
      }
    } catch (e) {
      // 409: la rutina o las restricciones cambiaron, y la propuesta ya no se puede aplicar.
      if (e instanceof ApiError && [400, 404, 409].includes(e.status)) {
        update({ ...action, status: 'expired' })
      }
      throw e
    }
  }

  const list = async () =>
    (await api<{ conversations: ConversationSummary[] }>(CONVERSATIONS)).conversations

  /** Borra una conversación o, sin id, todas. */
  async function remove(id?: string) {
    await api<void>(id ? `${CONVERSATIONS}/${id}` : CONVERSATIONS, { method: 'DELETE' })
    if (!id || id === conversationId.value) start()
  }

  function clear() {
    start()
    remaining.value = null
  }

  return {
    conversationId,
    messages,
    sending,
    partial,
    status,
    error,
    remaining,
    start,
    open,
    send,
    resolve,
    list,
    remove,
    clear,
  }
})
