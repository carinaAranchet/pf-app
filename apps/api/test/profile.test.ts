import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as repo from '../src/modules/profile/repo'
import { profileRow, setup, type TestContext } from './helpers'

vi.mock('../src/modules/profile/repo', () => ({
  ensureProfile: vi.fn(),
  updateProfile: vi.fn(),
  listEquipment: vi.fn(async () => []),
  replaceEquipment: vi.fn(),
  listRestrictions: vi.fn(async () => []),
  insertRestriction: vi.fn(),
  updateRestriction: vi.fn(),
  deleteRestriction: vi.fn(),
  revokeHealthConsent: vi.fn(),
}))

const restriction = {
  bodyZone: 'lumbar',
  type: 'evitar_carga_axial',
  severity: 'estricta',
  source: 'profesional',
}

let t: TestContext
beforeAll(async () => {
  t = await setup()
})
beforeEach(() => {
  vi.mocked(repo.ensureProfile).mockResolvedValue(profileRow())
})

describe('PATCH /v1/profile', () => {
  it('rechaza menores de 18 con un mensaje en español', async () => {
    const res = await t.call('/v1/profile', {
      method: 'PATCH',
      body: JSON.stringify({ birthYear: new Date().getFullYear() - 15 }),
    })
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toContain('mayores de 18')
  })

  it('rechaza días por semana fuera de rango', async () => {
    const res = await t.call('/v1/profile', {
      method: 'PATCH',
      body: JSON.stringify({ daysPerWeek: 9 }),
    })
    expect(res.status).toBe(400)
  })

  it('actualiza objetivo y disponibilidad', async () => {
    vi.mocked(repo.updateProfile).mockResolvedValue(
      profileRow({ trainingGoal: 'ganar_fuerza', daysPerWeek: 3 }),
    )
    const res = await t.call('/v1/profile', {
      method: 'PATCH',
      body: JSON.stringify({ trainingGoal: 'ganar_fuerza', daysPerWeek: 3 }),
    })
    expect(res.status).toBe(200)
    expect(repo.updateProfile).toHaveBeenCalledWith(expect.anything(), expect.any(String), {
      trainingGoal: 'ganar_fuerza',
      daysPerWeek: 3,
    })
  })
})

describe('Restricciones (datos de salud)', () => {
  it('no se pueden guardar sin consentimiento', async () => {
    const res = await t.call('/v1/restrictions', {
      method: 'POST',
      body: JSON.stringify(restriction),
    })
    expect(res.status).toBe(403)
    expect(repo.insertRestriction).not.toHaveBeenCalled()
  })

  it('con consentimiento se guardan', async () => {
    vi.mocked(repo.ensureProfile).mockResolvedValue(
      profileRow({ healthDataConsentAt: '2026-12-24T10:00:00.000Z' }),
    )
    vi.mocked(repo.insertRestriction).mockResolvedValue({
      id: '11111111-2222-4333-8444-555555555555',
      userId: 'x',
      notes: null,
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
      ...restriction,
    } as Awaited<ReturnType<typeof repo.insertRestriction>>)
    const res = await t.call('/v1/restrictions', {
      method: 'POST',
      body: JSON.stringify(restriction),
    })
    expect(res.status).toBe(201)
  })

  it('rechaza zonas que no están en la taxonomía', async () => {
    const res = await t.call('/v1/restrictions', {
      method: 'POST',
      body: JSON.stringify({ ...restriction, bodyZone: 'oreja' }),
    })
    expect(res.status).toBe(400)
  })

  it('borrar una restricción ajena devuelve 404', async () => {
    vi.mocked(repo.deleteRestriction).mockResolvedValue(false)
    const res = await t.call('/v1/restrictions/11111111-2222-4333-8444-555555555555', {
      method: 'DELETE',
    })
    expect(res.status).toBe(404)
  })
})
