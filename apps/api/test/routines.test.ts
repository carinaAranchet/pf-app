import { defaultPlan, ROUTINE_TEMPLATES, type RoutineDetail } from '@pf/shared'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as catalog from '../src/modules/catalog/repo'
import * as repo from '../src/modules/routines/repo'
import { setup, USER_ID, type TestContext } from './helpers'

vi.mock('../src/modules/routines/repo', () => ({
  countRecentVersions: vi.fn(),
  listRoutines: vi.fn(),
  findRoutine: vi.fn(),
  findVersion: vi.fn(),
  listVersions: vi.fn(),
  listDays: vi.fn(),
  createRoutine: vi.fn(),
  saveRoutine: vi.fn(),
  activateRoutine: vi.fn(),
  archiveRoutine: vi.fn(),
}))
vi.mock('../src/modules/catalog/repo', () => ({
  listExercisesByIds: vi.fn(),
  listExercisesBySlugs: vi.fn(),
  listContraindications: vi.fn(),
  listUserRestrictionTags: vi.fn(),
  listFavoriteIds: vi.fn(),
}))
vi.mock('../src/modules/profile/repo', () => ({ ensureProfile: vi.fn() }))

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ROUTINE = uuid(100)
const SQUAT = uuid(1)
const PLANK = uuid(2)
const RETIRED = uuid(3)

type Exercise = Awaited<ReturnType<typeof catalog.listExercisesByIds>>[number]
const exercise = (id: string, slug: string, isPublished = true) =>
  ({
    id,
    slug,
    name: slug,
    primaryMuscle: 'core',
    secondaryMuscles: [],
    equipment: [],
    difficulty: 'principiante',
    modality: 'fuerza',
    mediaKey: null,
    isPublished,
  }) as unknown as Exercise
const EXERCISES = [
  exercise(SQUAT, 'sentadilla'),
  exercise(PLANK, 'plancha'),
  exercise(RETIRED, 'retirado', false),
]

const item = (exerciseId: string, patch = {}) => ({
  exerciseId,
  ...defaultPlan('fuerza'),
  ...patch,
})
const routineRow = (patch = {}) => ({
  id: ROUTINE,
  userId: USER_ID,
  name: 'Mi rutina',
  isActive: true,
  currentVersion: 2,
  archivedAt: null,
  createdAt: '',
  updatedAt: '',
  ...patch,
})
const savedItem = (exerciseId: string, position: number) => ({
  id: uuid(300 + position),
  dayId: uuid(200),
  position,
  ...item(exerciseId),
})

let t: TestContext
beforeAll(async () => {
  t = await setup()
})
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(catalog.listExercisesByIds).mockImplementation(async (_db, ids) =>
    EXERCISES.filter((e) => ids.includes(e.id)),
  )
  vi.mocked(catalog.listContraindications).mockResolvedValue([
    { exerciseId: SQUAT, bodyZone: 'lumbar', type: 'evitar_carga_axial' },
  ])
  vi.mocked(catalog.listUserRestrictionTags).mockResolvedValue([
    { bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'estricta' },
  ])
  vi.mocked(catalog.listFavoriteIds).mockResolvedValue(new Set())
  vi.mocked(repo.findRoutine).mockResolvedValue(routineRow())
  vi.mocked(repo.findVersion).mockImplementation(async (_db, routineId, number) =>
    number <= 2
      ? { id: uuid(400 + number), routineId, number, createdAt: '2026-12-24 10:00:00+00' }
      : undefined,
  )
  vi.mocked(repo.listDays).mockResolvedValue([
    { id: uuid(200), name: 'Día 1', items: [savedItem(SQUAT, 0), savedItem(RETIRED, 1)] },
  ])
  vi.mocked(repo.createRoutine).mockResolvedValue(ROUTINE)
  vi.mocked(repo.saveRoutine).mockResolvedValue('ok')
})

const send = (method: string, path: string, body?: unknown) =>
  t.call(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })

describe('GET /v1/routines/:id', () => {
  it('incluye cada ejercicio con sus conflictos', async () => {
    const res = await t.call(`/v1/routines/${ROUTINE}`)
    expect(res.status).toBe(200)
    const routine = (await res.json()) as RoutineDetail
    expect(routine.version).toBe(2)
    expect(routine.days[0]!.items[0]!.exercise.conflicts).toHaveLength(1)
  })

  it('devuelve 404 si no es del usuario', async () => {
    vi.mocked(repo.findRoutine).mockResolvedValue(undefined)
    expect((await t.call(`/v1/routines/${ROUTINE}`)).status).toBe(404)
  })
})

describe('POST /v1/routines', () => {
  it('guarda los ejercicios ordenados por bloque', async () => {
    const res = await send('POST', '/v1/routines', {
      name: 'Nueva',
      days: [{ name: 'A', items: [item(SQUAT), item(PLANK, { block: 'calentamiento' })] }],
    })
    expect(res.status).toBe(201)
    const days = vi.mocked(repo.createRoutine).mock.calls[0]![3]
    expect(days[0]!.items.map((i) => i.exerciseId)).toEqual([PLANK, SQUAT])
  })

  it.each([
    ['inexistente', uuid(999)],
    ['despublicado', RETIRED],
  ])('rechaza un ejercicio %s', async (_name, id) => {
    const res = await send('POST', '/v1/routines', {
      name: 'Nueva',
      days: [{ name: 'A', items: [item(id)] }],
    })
    expect(res.status).toBe(400)
    expect(repo.createRoutine).not.toHaveBeenCalled()
  })

  it('avisa cuando se llega al máximo', async () => {
    vi.mocked(repo.createRoutine).mockResolvedValue('limit')
    const res = await send('POST', '/v1/routines', { name: 'X', days: [{ name: 'A', items: [] }] })
    expect(res.status).toBe(409)
  })
})

describe('POST /v1/routines/from-template', () => {
  it('traduce los slugs a ejercicios del catálogo', async () => {
    const template = ROUTINE_TEMPLATES[0]!
    vi.mocked(catalog.listExercisesBySlugs).mockImplementation(async (_db, slugs) =>
      slugs.map((s, i) => exercise(uuid(500 + i), s)),
    )
    const res = await send('POST', '/v1/routines/from-template', { templateId: template.id })
    expect(res.status).toBe(201)
    const [, , name, days] = vi.mocked(repo.createRoutine).mock.calls[0]!
    expect(name).toBe(template.name)
    expect(days.map((d) => d.items.length)).toEqual(template.days.map((d) => d.items.length))
    expect(days[0]!.items[0]).not.toHaveProperty('slug')
  })

  it('devuelve 404 si la plantilla no existe', async () => {
    expect((await send('POST', '/v1/routines/from-template', { templateId: 'x' })).status).toBe(404)
  })
})

describe('PUT /v1/routines/:id', () => {
  const same = [{ name: 'Día 1', items: [item(SQUAT), item(RETIRED)] }]
  const put = (days: unknown, name = 'Mi rutina') =>
    send('PUT', `/v1/routines/${ROUTINE}`, { name, baseVersion: 2, days })
  const saved = () => vi.mocked(repo.saveRoutine).mock.calls[0]![3]

  it('no crea una versión si solo cambia el nombre', async () => {
    expect((await put(same, 'Otro nombre')).status).toBe(200)
    expect(saved()).toEqual({ name: 'Otro nombre', baseVersion: 2, days: null })
  })

  it('crea una versión si cambia el contenido y conserva ejercicios despublicados', async () => {
    const days = [{ name: 'Día 1', items: [item(SQUAT, { sets: 5 }), item(RETIRED)] }]
    expect((await put(days)).status).toBe(200)
    expect(saved().days).toEqual(days)
  })

  it('responde 409 si la rutina cambió desde otro dispositivo', async () => {
    vi.mocked(repo.saveRoutine).mockResolvedValue('conflict')
    expect((await put(same)).status).toBe(409)
  })
})

describe('versiones y copias', () => {
  it('restaurar crea una versión nueva a partir de la anterior', async () => {
    const res = await send('POST', `/v1/routines/${ROUTINE}/versions/1/restore`)
    expect(res.status).toBe(200)
    const input = vi.mocked(repo.saveRoutine).mock.calls[0]![3]
    expect(input.baseVersion).toBe(2)
    expect(input.days).toHaveLength(1)
  })

  it('valida el número de versión', async () => {
    expect((await t.call(`/v1/routines/${ROUTINE}/versions/abc`)).status).toBe(400)
    expect((await t.call(`/v1/routines/${ROUTINE}/versions/9`)).status).toBe(404)
  })

  it('la copia respeta el largo máximo del nombre', async () => {
    vi.mocked(repo.findRoutine).mockResolvedValue(routineRow({ name: 'x'.repeat(60) }))
    expect((await send('POST', `/v1/routines/${ROUTINE}/duplicate`)).status).toBe(201)
    const name = vi.mocked(repo.createRoutine).mock.calls[0]![2]
    expect(name).toHaveLength(60)
    expect(name.endsWith(' (copia)')).toBe(true)
  })
})

it('eliminar o activar una rutina ajena devuelve 404', async () => {
  vi.mocked(repo.archiveRoutine).mockResolvedValue(false)
  vi.mocked(repo.activateRoutine).mockResolvedValue(false)
  expect((await send('DELETE', `/v1/routines/${ROUTINE}`)).status).toBe(404)
  expect((await send('POST', `/v1/routines/${ROUTINE}/activate`)).status).toBe(404)
})
