import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as profile from '../src/modules/profile/repo'
import * as repo from '../src/modules/progress/repo'
import { profileRow, setup, USER_ID, type TestContext } from './helpers'

vi.mock('../src/modules/progress/repo', () => ({
  listTrainedExercises: vi.fn(),
  listMeasurements: vi.fn(),
  saveMeasurement: vi.fn(),
  deleteMeasurement: vi.fn(),
}))
vi.mock('../src/modules/profile/repo', () => ({ ensureProfile: vi.fn() }))

const body = {
  weightKg: 70.5,
  waistCm: null,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
}

let t: TestContext
beforeAll(async () => {
  t = await setup()
})
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(profile.ensureProfile).mockResolvedValue(
    profileRow({ healthDataConsentAt: '2026-12-24T00:00:00.000Z' }),
  )
})
const put = (date: string, data: unknown = body) =>
  t.call(`/v1/measurements/${date}`, { method: 'PUT', body: JSON.stringify(data) })

describe('medidas', () => {
  it('se guardan por día', async () => {
    expect((await put('2026-12-20')).status).toBe(204)
    expect(repo.saveMeasurement).toHaveBeenCalledWith({}, USER_ID, '2026-12-20', body)
  })

  it('no se guardan sin consentimiento', async () => {
    vi.mocked(profile.ensureProfile).mockResolvedValue(profileRow())
    expect((await put('2026-12-20')).status).toBe(403)
    expect(repo.saveMeasurement).not.toHaveBeenCalled()
  })

  it('rechaza fechas inválidas o futuras y medidas vacías', async () => {
    expect((await put('2026-02-30')).status).toBe(400)
    expect((await put('ayer')).status).toBe(400)
    expect((await put('2999-01-01')).status).toBe(400)
    expect((await put('2026-12-20', { ...body, weightKg: null })).status).toBe(400)
    expect(repo.saveMeasurement).not.toHaveBeenCalled()
  })

  it('borrar un día sin medidas devuelve 404', async () => {
    vi.mocked(repo.deleteMeasurement).mockResolvedValue(false)
    expect((await t.call('/v1/measurements/2026-12-20', { method: 'DELETE' })).status).toBe(404)
  })
})

it('los ejercicios entrenados devuelven fechas ISO', async () => {
  vi.mocked(repo.listTrainedExercises).mockResolvedValue([
    { id: 'e', name: 'Remo', sessionCount: 2, lastDate: '2026-12-08 10:00:00+00' },
  ])
  const res = await t.call('/v1/progress/exercises')
  expect(await res.json()).toEqual({
    exercises: [{ id: 'e', name: 'Remo', sessionCount: 2, lastDate: '2026-12-08T10:00:00.000Z' }],
  })
})
