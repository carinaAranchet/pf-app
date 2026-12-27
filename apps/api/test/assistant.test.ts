import type { ChatEvent } from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { createMiddleware } from 'hono/factory'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import type { AppEnv } from '../src/env'
import { AiQuotaError, type AiProvider, type ModelMessage } from '../src/modules/assistant/provider'
import * as repo from '../src/modules/assistant/repo'
import * as catalog from '../src/modules/catalog/service'
import * as profiles from '../src/modules/profile/service'
import * as routines from '../src/modules/routines/service'
import { env, profileRow, USER_ID } from './helpers'

vi.mock('../src/modules/assistant/repo')
vi.mock('../src/modules/profile/service')
vi.mock('../src/modules/catalog/service')
vi.mock('../src/modules/routines/service')
vi.mock('../src/modules/goals/service', () => ({ listGoals: async () => [] }))
vi.mock('../src/modules/training/service', () => ({ listLastPerformance: async () => [] }))
vi.mock('../src/middleware/auth', async (original) => ({
  ...(await original<object>()),
  requireAuth: () =>
    createMiddleware<AppEnv>(async (c, next) => {
      c.set('user', { id: USER_ID, email: 'privado@example.com', authenticatedAt: 0 })
      await next()
    }),
}))

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const CONVERSATION = uuid(1)
const ACTION = uuid(9)
const sent: ModelMessage[][] = []
let reply: () => AsyncIterable<{ type: 'text'; text: string }>
const provider: AiProvider = {
  stream(messages) {
    sent.push(messages)
    return reply()
  },
}

const app = createApp({
  aiProvider: provider,
  dbMiddleware: createMiddleware<AppEnv>(async (c, next) => {
    c.set('db', {} as never)
    await next()
  }),
})
beforeEach(() => {
  vi.resetAllMocks()
  sent.length = 0
  reply = async function* () {
    yield { type: 'text', text: 'Hola' }
  }
  vi.mocked(profiles.getMe).mockResolvedValue({
    user: { id: USER_ID, email: null },
    profile: profileRow({ displayName: 'Nombre Privado', weightKg: 77.7 }),
    equipment: [],
    restrictions: [
      {
        id: uuid(5),
        bodyZone: 'lumbar',
        type: 'evitar_flexion',
        severity: 'moderada',
        source: 'profesional',
        notes: 'nota privada',
        createdAt: '',
      },
    ],
  } as never)
  vi.mocked(catalog.listExercises).mockResolvedValue([])
  vi.mocked(routines.listRoutines).mockResolvedValue([])
  vi.mocked(repo.reserveMessage).mockResolvedValue(3)
})

const call = (path: string, init: RequestInit = {}) =>
  app.request(`/v1/assistant${path}`, init, env as never)
const chat = (message = '¿Qué hago hoy?') =>
  call('/chat', {
    method: 'POST',
    body: JSON.stringify({
      conversationId: CONVERSATION,
      messageId: uuid(2),
      message,
      utcOffset: -180,
    }),
  })
const events = async (res: Response) =>
  (await res.text())
    .split('\n\n')
    .filter(Boolean)
    .map((e) => JSON.parse(e.replace('data: ', '')) as ChatEvent)

describe('chat', () => {
  it('responde y guarda la pregunta con la respuesta', async () => {
    const list = await events(await chat())
    expect(list[0]).toEqual({ type: 'delta', text: 'Hola' })
    expect(list.at(-1)).toMatchObject({
      type: 'done',
      message: { content: 'Hola', action: null },
      remaining: 17,
    })
    expect(vi.mocked(repo.saveExchange).mock.calls[0]![2]).toMatchObject({
      question: { id: uuid(2), content: '¿Qué hago hoy?' },
      answer: { content: 'Hola' },
    })
  })

  it('no envía al modelo nombre, email, peso ni notas; sí las restricciones', async () => {
    await (await chat()).text()
    const text = JSON.stringify(sent)
    expect(text).toContain('Lumbar: evitar flexión')
    for (const secret of ['Nombre Privado', 'privado@example.com', '77.7', 'nota privada']) {
      expect(text).not.toContain(secret)
    }
  })

  it('ante una urgencia responde sin el modelo y sin gastar un mensaje', async () => {
    const list = await events(await chat('me duele el pecho'))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ type: 'done', message: { notice: 'emergency' } })
    expect(sent).toHaveLength(0)
    expect(repo.reserveMessage).not.toHaveBeenCalled()
  })

  it('respeta el límite diario', async () => {
    vi.mocked(repo.reserveMessage).mockResolvedValue(null)
    expect((await chat()).status).toBe(429)
    expect(sent).toHaveLength(0)
  })

  it('si el modelo falla, avisa, no guarda nada y devuelve el mensaje', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    // eslint-disable-next-line require-yield
    reply = async function* () {
      throw new AiQuotaError('3036')
    }
    const list = await events(await chat())
    expect(list.at(-1)).toMatchObject({ type: 'error', message: expect.stringContaining('21 h') })
    expect(repo.releaseMessage).toHaveBeenCalled()
    expect(repo.saveExchange).not.toHaveBeenCalled()
  })

  it('no deja escribir ni leer conversaciones de otro usuario', async () => {
    vi.mocked(repo.findConversation).mockResolvedValue({ userId: uuid(77) } as never)
    expect((await chat()).status).toBe(404)
    expect((await call(`/conversations/${CONVERSATION}`)).status).toBe(404)
    expect(sent).toHaveLength(0)
  })
})

describe('propuestas', () => {
  const row = {
    id: ACTION,
    kind: 'update_routine',
    title: 'T',
    changes: ['c'],
    status: 'confirmed',
    routineId: null,
    payload: {
      routineId: uuid(50),
      input: { name: 'R', baseVersion: 1, days: [{ name: 'A', items: [{ exerciseId: 'e1' }] }] },
    },
  }
  const confirm = () => call(`/actions/${ACTION}/confirm`, { method: 'POST' })
  beforeEach(() => {
    vi.mocked(repo.moveAction).mockImplementation(
      async (_db, _user, _id, _from, status, routineId) =>
        ({ ...row, status, routineId: routineId ?? null }) as never,
    )
    vi.mocked(routines.getRoutine).mockResolvedValue({ days: [], currentVersion: 1 } as never)
    vi.mocked(catalog.getExerciseSummaries).mockResolvedValue(new Map())
  })

  it('confirmar aplica el cambio', async () => {
    const res = await confirm()
    expect(await res.json()).toMatchObject({ status: 'confirmed', routineId: uuid(50) })
    expect(routines.updateRoutine).toHaveBeenCalledWith({}, USER_ID, uuid(50), row.payload.input)
  })

  it('confirmar dos veces no lo aplica de nuevo', async () => {
    vi.mocked(repo.moveAction).mockResolvedValue(undefined)
    vi.mocked(repo.findAction).mockResolvedValue({ ...row, routineId: uuid(50) } as never)
    expect((await confirm()).status).toBe(200)
    expect(routines.updateRoutine).not.toHaveBeenCalled()
  })

  it('vuelve a controlar las restricciones al confirmar', async () => {
    vi.mocked(catalog.getExerciseSummaries).mockResolvedValue(
      new Map([['e1', { name: 'Peso muerto', conflicts: [{}] }]]) as never,
    )
    expect((await confirm()).status).toBe(409)
    expect(routines.updateRoutine).not.toHaveBeenCalled()
    expect(vi.mocked(repo.moveAction).mock.lastCall![4]).toBe('expired')
  })

  it('si la rutina cambió, la propuesta vence; si falla la base, se puede reintentar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(routines.getRoutine).mockResolvedValueOnce({ days: [], currentVersion: 2 } as never)
    expect((await confirm()).status).toBe(409)
    expect(routines.updateRoutine).not.toHaveBeenCalled()
    expect(vi.mocked(repo.moveAction).mock.lastCall![4]).toBe('expired')
    vi.mocked(routines.updateRoutine).mockRejectedValueOnce(
      new HTTPException(409, { message: 'La rutina cambió.' }),
    )
    expect((await confirm()).status).toBe(409)
    expect(vi.mocked(repo.moveAction).mock.lastCall![4]).toBe('expired')
    vi.mocked(routines.updateRoutine).mockRejectedValueOnce(new Error('sin conexión'))
    expect((await confirm()).status).toBe(500)
    expect(vi.mocked(repo.moveAction).mock.lastCall![4]).toBe('pending')
  })
})
