import { describe, expect, it } from 'vitest'
import { saveSessionSchema, suggestSet, volumeOf } from './index'

const uuid = '00000000-0000-4000-8000-000000000001'
const at = '2026-12-24T10:00:00.000Z'
const set = { id: uuid, reps: 10, durationSeconds: null, weightKg: 20, completedAt: at }
const exercise = {
  id: uuid,
  exerciseId: uuid,
  routineItemId: null,
  rpe: null,
  pain: null,
  painZone: null,
  sets: [set],
}
const session = {
  routineDayId: uuid,
  startedAt: at,
  finishedAt: '2026-12-24T11:00:00.000Z',
  durationSeconds: 3600,
  fatigue: null,
  exercises: [exercise],
}

describe('saveSessionSchema', () => {
  it('acepta una sesión válida', () => {
    expect(saveSessionSchema.safeParse(session).success).toBe(true)
  })
  it.each([
    ['sin ninguna serie', { exercises: [{ ...exercise, sets: [] }] }],
    ['que termina antes de empezar', { finishedAt: '2026-12-24T09:00:00.000Z' }],
    ['con dolor fuera de escala', { exercises: [{ ...exercise, pain: 11 }] }],
    [
      'con repeticiones y tiempo a la vez',
      { exercises: [{ ...exercise, sets: [{ ...set, durationSeconds: 5 }] }] },
    ],
  ])('rechaza una sesión %s', (_name, patch) => {
    expect(saveSessionSchema.safeParse({ ...session, ...patch }).success).toBe(false)
  })
})

it('calcula el volumen solo con series con peso', () => {
  expect(volumeOf([set, set, { ...set, weightKg: null }])).toBe(400)
})

describe('suggestSet', () => {
  const plan = { repsMin: 8, durationSeconds: null, weightKg: null }
  const last = { sets: [{ reps: 8, durationSeconds: null, weightKg: 40 }], pain: null }
  it('usa lo planificado y la última carga', () => {
    expect(suggestSet(plan, [], last)).toEqual({ reps: 8, durationSeconds: null, weightKg: 40 })
    expect(suggestSet({ ...plan, weightKg: 45 }, [], last).weightKg).toBe(45)
    expect(suggestSet(plan, []).weightKg).toBeNull()
  })
  it('repite la serie anterior de la misma sesión', () => {
    const done = [{ reps: 6, durationSeconds: null, weightKg: 35 }]
    expect(suggestSet(plan, done, last)).toEqual(done[0])
  })
  it('no propone más peso si la última vez hubo dolor alto (RN-011)', () => {
    expect(suggestSet({ ...plan, weightKg: 45 }, [], { ...last, pain: 7 }).weightKg).toBe(40)
    expect(suggestSet({ ...plan, weightKg: 30 }, [], { ...last, pain: 9 }).weightKg).toBe(30)
    expect(suggestSet({ ...plan, weightKg: 45 }, [], { ...last, pain: 6 }).weightKg).toBe(45)
  })
})
