import type { GoalInput } from '@pf/shared'
import { createMiddleware } from 'hono/factory'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import type { AppEnv } from '../src/env'
import * as catalog from '../src/modules/catalog/service'
import * as goalRepo from '../src/modules/goals/repo'
import { listGoals } from '../src/modules/goals/service'
import * as profiles from '../src/modules/profile/service'
import * as reminderRepo from '../src/modules/reminders/repo'
import { sendDueReminders } from '../src/modules/reminders/service'
import { env, profileRow, USER_ID } from './helpers'

vi.mock('../src/modules/goals/repo')
vi.mock('../src/modules/reminders/repo')
vi.mock('../src/modules/catalog/service')
vi.mock('../src/modules/profile/service')
vi.mock('../src/middleware/auth', async (original) => ({
  ...(await original<object>()),
  requireAuth: () =>
    createMiddleware<AppEnv>(async (c, next) => {
      c.set('user', { id: USER_ID, email: null, authenticatedAt: 0 })
      await next()
    }),
}))

const app = createApp({
  dbMiddleware: createMiddleware<AppEnv>(async (c, next) => {
    c.set('db', {} as never)
    await next()
  }),
})
const send = async (method: string, path: string, body?: unknown) => {
  const res = await app.request(
    `/v1${path}`,
    { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } },
    env as never,
  )
  const text = await res.text()
  return { status: res.status, error: text ? (JSON.parse(text) as { error?: string }).error : '' }
}
const ID = '00000000-0000-4000-8000-000000000001'
const goal = (o: Partial<GoalInput> = {}): GoalInput => ({
  title: 'G',
  category: 'otro',
  metric: 'measurement',
  unit: null,
  exerciseId: null,
  measurement: 'weightKg',
  startValue: 80,
  targetValue: 76,
  startDate: '2026-12-01',
  targetDate: null,
  milestones: [],
  ...o,
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(profiles.getMe).mockResolvedValue({ profile: profileRow({ heightCm: 170 }) } as never)
  vi.mocked(goalRepo.countOpen).mockResolvedValue(0)
  vi.mocked(goalRepo.insertGoal).mockResolvedValue(ID)
})

describe('objetivos', () => {
  it('aplica los límites de peso y la cantidad máxima', async () => {
    expect((await send('POST', '/goals', goal())).status).toBe(201)
    const unsafe = await send('POST', '/goals', goal({ targetValue: 60 }))
    expect(unsafe.status).toBe(400)
    expect(unsafe.error).toContain('72 kg')
    vi.mocked(goalRepo.countOpen).mockResolvedValue(20)
    expect((await send('POST', '/goals', goal())).status).toBe(409)
  })

  it('exige un ejercicio existente y no deja cambiar cómo se mide', async () => {
    vi.mocked(catalog.getExerciseSummaries).mockResolvedValue(new Map())
    const exercise = goal({
      metric: 'exercise_weight',
      measurement: null,
      exerciseId: ID,
      targetValue: 90,
    })
    expect((await send('POST', '/goals', exercise)).status).toBe(400)
    vi.mocked(goalRepo.findGoal).mockResolvedValue({ metric: 'habit' } as never)
    expect((await send('PUT', `/goals/${ID}`, goal())).status).toBe(400)
  })

  it('no anota avances en objetivos automáticos, cerrados ni futuros', async () => {
    const entry = (date = '2026-01-05') => send('PUT', `/goals/${ID}/entries/${date}`, { value: 5 })
    vi.mocked(goalRepo.findGoal).mockResolvedValue({ metric: 'sessions', closedAt: null } as never)
    expect((await entry()).status).toBe(400)
    vi.mocked(goalRepo.findGoal).mockResolvedValue({ metric: 'habit', closedAt: 'x' } as never)
    expect((await entry()).status).toBe(409)
    vi.mocked(goalRepo.findGoal).mockResolvedValue({ metric: 'habit', closedAt: null } as never)
    expect((await entry('2999-01-01')).status).toBe(400)
    expect((await entry()).status).toBe(204)
    expect(goalRepo.saveEntry).toHaveBeenCalledWith({}, ID, '2026-01-05', 1)
  })

  it('calcula el avance solo, en la hora local y hasta que se cierra', async () => {
    const row = (o: object) => ({
      id: ID,
      ...goal(),
      status: 'active',
      closedAt: null,
      exerciseName: null,
      ...o,
    })
    vi.mocked(goalRepo.listGoals).mockResolvedValue([
      row({ metric: 'exercise_weight', exerciseId: 'e' }),
      row({ metric: 'sessions', closedAt: '2026-12-03T12:00:00Z' }),
      row({ metric: 'measurement' }),
    ] as never)
    vi.mocked(goalRepo.listEntries).mockResolvedValue([])
    vi.mocked(goalRepo.listBestWeights).mockResolvedValue([
      { exerciseId: 'e', at: '2026-12-01T01:00:00Z', value: 99 }, // 30/11 a las 22 en Argentina
      { exerciseId: 'e', at: '2026-12-02T12:00:00Z', value: 30 },
      { exerciseId: 'e', at: '2026-12-04T12:00:00Z', value: 25 },
    ])
    vi.mocked(goalRepo.listSessionStarts).mockResolvedValue([
      '2026-12-02T12:00:00Z',
      '2026-12-03T12:00:00Z',
      '2026-12-04T12:00:00Z',
    ])
    vi.mocked(goalRepo.listMeasurements).mockResolvedValue([
      { date: '2026-12-01', weightKg: 80 },
      { date: '2026-12-08', weightKg: 79 },
      { date: '2026-12-09', weightKg: null },
    ] as never)
    const goals = await listGoals({} as never, USER_ID, -180)
    expect(goals.map((g) => [g.current, g.history.length])).toEqual([
      [30, 2],
      [2, 2],
      [79, 2],
    ])
  })
})

describe('envío de recordatorios', () => {
  // Lunes 28/12/2026, 09:01 en Argentina.
  const now = new Date('2026-12-28T12:01:00Z')
  const db = { transaction: (run: (tx: object) => unknown) => run({}) } as never
  const due = (o: object = {}) => ({
    id: 'r1',
    userId: USER_ID,
    type: 'agua',
    title: 'Agua',
    time: '09:00',
    days: [1, 3],
    nextAt: '2026-12-28T12:00:00Z',
    ...o,
  })
  const settings = {
    timeZone: 'America/Argentina/Buenos_Aires',
    quietStart: null,
    quietEnd: null,
    pausedUntil: null,
  }
  const run = () => sendDueReminders(db, null, now)
  beforeEach(() => {
    vi.mocked(reminderRepo.claimDue).mockResolvedValue([due()] as never)
    vi.mocked(reminderRepo.findSettings).mockResolvedValue(settings)
  })

  it('avisa y programa el siguiente', async () => {
    expect(await run()).toEqual({ notified: 1, pushed: 0 })
    expect(reminderRepo.setNext).toHaveBeenCalledWith({}, 'r1', '2026-12-30T12:00:00.000Z')
    expect(reminderRepo.insertNotification).toHaveBeenCalledWith(
      {},
      USER_ID,
      expect.objectContaining({ title: 'Agua', url: '/comidas' }),
    )
  })

  it.each([
    ['en horario de silencio', {}, { quietStart: '22:00', quietEnd: '10:00' }, false],
    ['en descanso', {}, { pausedUntil: '2026-12-28' }, false],
    ['si venció hace más de una hora', { nextAt: '2026-12-28T11:00:00Z' }, {}, false],
    ['si ya entrenó hoy', { type: 'entrenamiento' }, {}, true],
  ])('no avisa %s, pero programa el siguiente', async (_name, reminder, extra, trained) => {
    vi.mocked(reminderRepo.claimDue).mockResolvedValue([due(reminder)] as never)
    vi.mocked(reminderRepo.findSettings).mockResolvedValue({ ...settings, ...extra })
    vi.mocked(reminderRepo.trainedSince).mockResolvedValue(trained)
    expect((await run()).notified).toBe(0)
    expect(reminderRepo.setNext).toHaveBeenCalled()
  })

  it('olvida los dispositivos que ya no existen', async () => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair
    const raw = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString(
      'base64url',
    )
    const privateKey = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey))
    const device = (n: number) => ({
      endpoint: `https://fcm.googleapis.com/${n}`,
      userId: USER_ID,
      p256dh: raw,
      auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    })
    vi.mocked(reminderRepo.listSubscriptions).mockResolvedValue([device(1), device(2)] as never)
    const fetchMock = vi.fn(
      async (url: string) => new Response('', { status: url.endsWith('1') ? 201 : 410 }),
    )
    vi.stubGlobal('fetch', fetchMock)
    expect(await sendDueReminders(db, { privateKey, subject: 'https://a.dev' }, now)).toEqual({
      notified: 1,
      pushed: 1,
    })
    expect(reminderRepo.forgetSubscriptions).toHaveBeenCalledWith(db, [
      'https://fcm.googleapis.com/2',
    ])
    vi.unstubAllGlobals()
  })
})

describe('aviso de prueba', () => {
  it('no manda nada a un dispositivo que no es del usuario', async () => {
    vi.mocked(reminderRepo.listSubscriptions).mockResolvedValue([])
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const res = await app.request(
      '/v1/push/test',
      {
        method: 'POST',
        body: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/ajeno' }),
        headers: { 'Content-Type': 'application/json' },
      },
      env as never,
    )
    expect(await res.json()).toEqual({ result: 'gone' })
    expect(reminderRepo.listSubscriptions).toHaveBeenCalledWith(expect.anything(), [USER_ID])
    expect(fetchMock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
