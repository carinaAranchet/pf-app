import 'fake-indexeddb/auto'
import type { RoutineDetail } from '@pf/shared'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '@/lib/api'
import { db, setLocalUser } from '@/lib/offline-db'
import { useTrainingStore } from './training'

vi.mock('@/lib/supabase', () => ({ supabase: {}, readStoredSession: () => null }))
vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  api: vi.fn(),
  cachedGet: vi.fn(async () => ({ sessions: [], exercises: [] })),
}))

const exercise = { id: 'e1', slug: 'e1', name: 'E1', modality: 'fuerza', conflicts: [] }
const day = {
  id: 'd1',
  name: 'Día 1',
  items: [{ id: 'i1', exerciseId: 'e1', exercise, sets: 3, repsMin: 8, restSeconds: 60 }],
}
const routine = { id: 'r1', name: 'R', days: [day] } as unknown as RoutineDetail
const set = { reps: 8, durationSeconds: null, weightKg: 40 }
const puts = () => vi.mocked(api).mock.calls.map(([path]) => path)

/** Simula cerrar y volver a abrir la app. */
function reopen() {
  setActivePinia(createPinia())
  return useTrainingStore()
}
async function train(store = useTrainingStore()) {
  await store.start(routine, routine.days[0]!)
  store.logSet(set)
  return (await store.finish(null))!
}

beforeEach(async () => {
  setActivePinia(createPinia())
  setLocalUser('u1')
  await db.sessions.clear()
  vi.mocked(api).mockReset().mockResolvedValue(undefined)
})

it('recupera la sesión en curso al reabrir la app', async () => {
  const store = useTrainingStore()
  await store.start(routine, routine.days[0]!)
  store.logSet(set)
  store.logSet(set)
  await vi.waitFor(async () =>
    expect((await db.sessions.toArray())[0]?.exercises[0]?.sets).toHaveLength(2),
  )
  const again = reopen()
  await again.init()
  expect(again.current?.sets).toHaveLength(2)
  expect(again.active?.restEndsAt).toBeGreaterThan(Date.now())
})

describe('sincronización', () => {
  it('reintenta con el mismo id hasta que se envía', async () => {
    vi.mocked(api).mockRejectedValue(new ApiError(0, 'sin red'))
    const id = await train()
    await useTrainingStore().sync()
    expect(useTrainingStore().pending).toHaveLength(1)

    vi.mocked(api).mockResolvedValue(undefined)
    const again = reopen()
    await again.sync()
    expect(again.pending).toHaveLength(0)
    expect((await db.sessions.get(id))?.status).toBe('synced')
    expect(new Set(puts())).toEqual(new Set([`/v1/sessions/${id}`]))
  })

  it('envía también la sesión que termina mientras se envía otra', async () => {
    let release = () => {}
    vi.mocked(api).mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve(undefined as never))),
    )
    await train()
    await vi.waitFor(() => expect(api).toHaveBeenCalledTimes(1))
    await train()
    release()
    await useTrainingStore().sync()
    expect(useTrainingStore().pending).toHaveLength(0)
    expect(new Set(puts()).size).toBe(2)
  })

  it('una sesión rechazada no frena a las demás ni se pierde', async () => {
    vi.mocked(api).mockRejectedValue(new ApiError(0, 'sin red'))
    const store = useTrainingStore()
    const bad = await train()
    const good = await train()
    await store.sync()
    vi.mocked(api).mockImplementation(async (path) => {
      if (path.endsWith(bad)) throw new ApiError(400, 'Datos inválidos')
      return undefined as never
    })
    await store.sync()
    expect(store.pending.map((s) => [s.id, s.syncError])).toEqual([[bad, 'Datos inválidos']])
    expect((await db.sessions.get(good))?.status).toBe('synced')
  })

  it('no envía sesiones de otro usuario del mismo dispositivo', async () => {
    vi.mocked(api).mockRejectedValue(new ApiError(0, 'sin red'))
    await train()
    await useTrainingStore().sync()
    vi.mocked(api).mockReset().mockResolvedValue(undefined)
    useTrainingStore().clear()
    setLocalUser('u2')
    await useTrainingStore().sync()
    expect(api).not.toHaveBeenCalled()
    expect(await db.sessions.count()).toBe(1)
  })
})
