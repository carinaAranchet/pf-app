import type { LastPerformance } from '@pf/shared'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as catalog from '../src/modules/catalog/repo'
import * as profile from '../src/modules/profile/repo'
import * as repo from '../src/modules/training/repo'
import { profileRow, setup, type TestContext } from './helpers'

vi.mock('../src/modules/training/repo', () => ({
  countRecentSessions: vi.fn(),
  findDayItemIds: vi.fn(),
  saveSession: vi.fn(),
  listSessions: vi.fn(),
  listLatestEntries: vi.fn(),
  listExerciseEntries: vi.fn(),
  listSets: vi.fn(),
}))
vi.mock('../src/modules/catalog/repo', () => ({ listExercisesByIds: vi.fn() }))
vi.mock('../src/modules/profile/repo', () => ({ ensureProfile: vi.fn() }))

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const SESSION = uuid(1)
const ITEM = uuid(2)
const SQUAT = uuid(3)
const at = '2026-12-24T10:00:00.000Z'
const exercise = {
  id: uuid(10),
  exerciseId: SQUAT,
  routineItemId: ITEM as string | null,
  rpe: 8,
  pain: 7,
  painZone: 'rodilla',
  sets: [{ id: uuid(20), reps: 8, durationSeconds: null, weightKg: 40, completedAt: at }],
}
const session = {
  routineDayId: uuid(4),
  startedAt: at,
  finishedAt: at,
  durationSeconds: 0,
  fatigue: 5,
  exercises: [exercise],
}

let t: TestContext
beforeAll(async () => {
  t = await setup()
})
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(profile.ensureProfile).mockResolvedValue(profileRow({ healthDataConsentAt: at }))
  vi.mocked(repo.findDayItemIds).mockResolvedValue(new Set([ITEM]))
  vi.mocked(repo.saveSession).mockResolvedValue(true)
  vi.mocked(catalog.listExercisesByIds).mockImplementation(
    async (_db, ids) => ids.map((id) => ({ id })) as never,
  )
})
const put = (body: unknown = session) =>
  t.call(`/v1/sessions/${SESSION}`, { method: 'PUT', body: JSON.stringify(body) })
const saved = () => vi.mocked(repo.saveSession).mock.calls[0]![3]

describe('PUT /v1/sessions/:id', () => {
  it('guarda el dolor si hay consentimiento', async () => {
    expect((await put()).status).toBe(204)
    expect(saved().exercises[0]).toMatchObject({ pain: 7, painZone: 'rodilla' })
  })

  it('descarta el dolor si no hay consentimiento, pero guarda la sesión', async () => {
    vi.mocked(profile.ensureProfile).mockResolvedValue(profileRow())
    expect((await put()).status).toBe(204)
    expect(saved().exercises[0]).toMatchObject({ pain: null, painZone: null, rpe: 8 })
  })

  it('rechaza días ajenos, ítems de otro día y ejercicios inexistentes', async () => {
    vi.mocked(repo.findDayItemIds).mockResolvedValueOnce(undefined)
    expect((await put()).status).toBe(400)
    const other = { ...exercise, routineItemId: uuid(99) }
    expect((await put({ ...session, exercises: [other] })).status).toBe(400)
    vi.mocked(catalog.listExercisesByIds).mockResolvedValueOnce([])
    expect((await put()).status).toBe(400)
    expect(repo.saveSession).not.toHaveBeenCalled()
  })

  it('devuelve 404 si el id es de otro usuario', async () => {
    vi.mocked(repo.saveSession).mockResolvedValue(false)
    expect((await put()).status).toBe(404)
  })
})

it('la última carga conserva el dolor anotado después sin series', async () => {
  const entry = (id: string, date: string, pain: number | null) => ({
    id,
    exerciseId: SQUAT,
    date,
    rpe: null,
    pain,
  })
  vi.mocked(repo.listLatestEntries).mockImplementation(async (_db, _user, withSets) =>
    withSets ? [entry(uuid(30), '2026-12-01', 2)] : [entry(uuid(31), '2026-12-08', 8)],
  )
  vi.mocked(repo.listSets).mockResolvedValue([
    { sessionExerciseId: uuid(30), reps: 8, durationSeconds: null, weightKg: 40 },
  ])
  const res = await t.call('/v1/sessions/last-performance')
  const { exercises } = (await res.json()) as { exercises: LastPerformance[] }
  expect(exercises).toEqual([
    {
      exerciseId: SQUAT,
      date: '2026-12-01T00:00:00.000Z',
      sets: [{ reps: 8, durationSeconds: null, weightKg: 40 }],
      rpe: null,
      pain: 8,
    },
  ])
})
