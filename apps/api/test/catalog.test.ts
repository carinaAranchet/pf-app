import type { ExerciseDetail, ExerciseSummary } from '@pf/shared'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as repo from '../src/modules/catalog/repo'
import { setup, type TestContext } from './helpers'

vi.mock('../src/modules/catalog/repo', () => ({
  listPublishedExercises: vi.fn(),
  findExerciseBySlug: vi.fn(),
  findExerciseById: vi.fn(),
  listContraindications: vi.fn(),
  listAlternatives: vi.fn(),
  listFavoriteIds: vi.fn(),
  listUserRestrictionTags: vi.fn(),
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
}))
vi.mock('../src/modules/profile/repo', () => ({ ensureProfile: vi.fn() }))

const ID = {
  deadlift: '00000000-0000-4000-8000-000000000001',
  bridge: '00000000-0000-4000-8000-000000000002',
  rdl: '00000000-0000-4000-8000-000000000003',
}

function exercise(id: string, slug: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    slug,
    name: slug,
    description: 'd',
    primaryMuscle: 'gluteos',
    secondaryMuscles: '{isquiotibiales}', // como texto, para cubrir asArray
    equipment: [],
    difficulty: 'principiante',
    modality: 'fuerza',
    instructions: ['a'],
    commonMistakes: ['b'],
    precautions: [],
    mediaKey: null,
    mediaCredit: null,
    isPublished: true,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  } as unknown as Awaited<ReturnType<typeof repo.findExerciseBySlug>> & object
}

let t: TestContext
beforeAll(async () => {
  t = await setup()
})
beforeEach(() => {
  vi.mocked(repo.listUserRestrictionTags).mockResolvedValue([
    { bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'estricta' },
  ])
  vi.mocked(repo.listFavoriteIds).mockResolvedValue(new Set([ID.bridge]))
  vi.mocked(repo.listContraindications).mockResolvedValue([
    { exerciseId: ID.deadlift, bodyZone: 'lumbar', type: 'evitar_carga_axial' },
    { exerciseId: ID.rdl, bodyZone: 'lumbar', type: 'evitar_flexion' },
  ])
})

describe('GET /v1/exercises', () => {
  it('marca conflictos con las restricciones del usuario y favoritos', async () => {
    vi.mocked(repo.listPublishedExercises).mockResolvedValue([
      exercise(ID.deadlift, 'peso-muerto'),
      exercise(ID.bridge, 'puente-gluteos'),
    ])
    const res = await t.call('/v1/exercises')
    expect(res.status).toBe(200)
    const { exercises } = (await res.json()) as { exercises: ExerciseSummary[] }
    const deadlift = exercises.find((e) => e.slug === 'peso-muerto')!
    const bridge = exercises.find((e) => e.slug === 'puente-gluteos')!
    expect(deadlift.conflicts).toEqual([
      { bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'estricta' },
    ])
    expect(bridge.conflicts).toEqual([])
    expect(bridge.isFavorite).toBe(true)
    expect(bridge.secondaryMuscles).toEqual(['isquiotibiales'])
  })
})

describe('GET /v1/exercises/:slug', () => {
  it('devuelve el detalle con las alternativas compatibles primero', async () => {
    vi.mocked(repo.findExerciseBySlug).mockResolvedValue(exercise(ID.deadlift, 'peso-muerto'))
    // La segunda alternativa no tiene conflictos: debe quedar primera.
    vi.mocked(repo.listUserRestrictionTags).mockResolvedValue([
      { bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'estricta' },
      { bodyZone: 'lumbar', type: 'evitar_flexion', severity: 'moderada' },
    ])
    vi.mocked(repo.listAlternatives).mockResolvedValue([
      exercise(ID.rdl, 'peso-muerto-rumano'),
      exercise(ID.bridge, 'puente-gluteos'),
    ])
    const res = await t.call('/v1/exercises/peso-muerto')
    expect(res.status).toBe(200)
    const detail = (await res.json()) as ExerciseDetail
    expect(detail.conflicts).toHaveLength(1)
    expect(detail.contraindications).toEqual([{ bodyZone: 'lumbar', type: 'evitar_carga_axial' }])
    expect(detail.alternatives.map((a) => a.slug)).toEqual(['puente-gluteos', 'peso-muerto-rumano'])
  })

  it('devuelve 404 si no existe', async () => {
    vi.mocked(repo.findExerciseBySlug).mockResolvedValue(undefined)
    const res = await t.call('/v1/exercises/no-existe')
    expect(res.status).toBe(404)
  })
})

describe('Favoritos', () => {
  it('marca un favorito', async () => {
    vi.mocked(repo.findExerciseById).mockResolvedValue(exercise(ID.bridge, 'puente-gluteos'))
    const res = await t.call(`/v1/exercises/${ID.bridge}/favorite`, { method: 'PUT' })
    expect(res.status).toBe(204)
    expect(repo.addFavorite).toHaveBeenCalled()
  })

  it('rechaza ids inválidos', async () => {
    const res = await t.call('/v1/exercises/xyz/favorite', { method: 'PUT' })
    expect(res.status).toBe(400)
  })
})
