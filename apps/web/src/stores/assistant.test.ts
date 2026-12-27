import type { AssistantAction, AssistantMessage, ChatEvent } from '@pf/shared'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { api, ApiError, apiStream } from '@/lib/api'
import { useAssistantStore } from './assistant'

vi.mock('@/lib/supabase', () => ({ supabase: {}, readStoredSession: () => null }))
vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  api: vi.fn(),
  apiStream: vi.fn(),
  cachedGet: vi.fn(async () => ({ routines: [] })),
}))

const action: AssistantAction = {
  id: 'p1',
  kind: 'update_routine',
  title: 'T',
  changes: [],
  status: 'pending',
  routineId: null,
}
const answer: AssistantMessage = {
  id: 'a1',
  role: 'assistant',
  content: 'Hola',
  notice: null,
  exercises: [],
  action,
}
const respond = (...events: ChatEvent[]) =>
  vi.mocked(apiStream).mockImplementationOnce(async (_path, _body, onEvent) => {
    events.forEach((e) => onEvent(e as never))
  })
const sentId = (call: number) =>
  (vi.mocked(apiStream).mock.calls[call]![1] as { messageId: string }).messageId

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(apiStream).mockReset()
  vi.mocked(api).mockReset()
})

it('muestra la pregunta y la respuesta', async () => {
  const store = useAssistantStore()
  respond(
    { type: 'delta', text: 'Voy' },
    { type: 'reset' },
    { type: 'done', message: answer, remaining: 5 },
  )
  expect(await store.send('Hola')).toBe(true)
  expect(store.messages.map((m) => m.content)).toEqual(['Hola', 'Hola'])
  expect([store.sending, store.partial, store.remaining]).toEqual([false, '', 5])
})

it('si falla saca el mensaje, y al reintentar usa el mismo id', async () => {
  const store = useAssistantStore()
  respond({ type: 'error', message: 'No pude responder.' })
  expect(await store.send('Hola')).toBe(false)
  expect([store.messages.length, store.error]).toEqual([0, 'No pude responder.'])
  respond({ type: 'delta', text: 'a medias' })
  expect(await store.send('Hola')).toBe(false)
  expect(store.error).toContain('Se cortó')
  respond({ type: 'done', message: answer, remaining: 5 })
  expect(await store.send('Hola')).toBe(true)
  expect(new Set([sentId(0), sentId(1), sentId(2)]).size).toBe(1)
})

it('no mezcla la respuesta con otra conversación abierta mientras tanto', async () => {
  const store = useAssistantStore()
  vi.mocked(apiStream).mockImplementationOnce(async (_path, _body, onEvent) => {
    store.start()
    onEvent({ type: 'done', message: answer, remaining: 5 } as never)
  })
  await store.send('Hola')
  expect(store.messages).toEqual([])
})

it('una propuesta que ya no se puede aplicar queda vencida; un corte de red no', async () => {
  const store = useAssistantStore()
  store.start('c1', [answer])
  vi.mocked(api).mockRejectedValueOnce(new ApiError(0, 'sin red'))
  await expect(store.resolve(action, 'confirm')).rejects.toThrow()
  expect(store.messages[0]!.action!.status).toBe('pending')
  vi.mocked(api).mockRejectedValueOnce(new ApiError(409, 'cambió'))
  await expect(store.resolve(action, 'confirm')).rejects.toThrow('cambió')
  expect(store.messages[0]!.action!.status).toBe('expired')
})
