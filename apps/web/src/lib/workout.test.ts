import {
  saveSessionSchema,
  type ExerciseSummary,
  type Modality,
  type RoutineDetail,
} from '@pf/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import * as w from './workout'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const exercise = (n: number, modality: Modality = 'fuerza'): ExerciseSummary => ({
  id: uuid(n),
  slug: `e${n}`,
  name: `E${n}`,
  primaryMuscle: 'core',
  secondaryMuscles: [],
  equipment: [],
  difficulty: 'principiante',
  modality,
  mediaKey: null,
  isFavorite: false,
  conflicts: [],
})
const item = (n: number) => ({
  id: uuid(100 + n),
  exerciseId: uuid(n),
  exercise: exercise(n),
  block: 'principal' as const,
  sets: 2,
  repsMin: 8,
  repsMax: 12,
  durationSeconds: null,
  weightKg: 40,
  restSeconds: 90,
  notes: null,
})
const day = { id: uuid(50), name: 'Día 1', items: [item(1), item(2)] }
const routine: RoutineDetail = {
  id: uuid(60),
  name: 'R',
  isActive: true,
  version: 1,
  currentVersion: 1,
  versionCreatedAt: '',
  days: [day],
}
const T0 = Date.parse('2026-12-24T10:00:00Z')
const set = { reps: 10, durationSeconds: null, weightKg: 40 }

let s: w.LocalSession
beforeEach(() => {
  s = w.createSession(uuid(9), routine, day, T0)
})

it('las pausas no cuentan en la duración y cortan el descanso', () => {
  w.addSet(s, set, T0 + 60_000)
  expect(s.restEndsAt).toBe(T0 + 150_000)
  w.pause(s, T0 + 100_000)
  expect(s.restEndsAt).toBeNull()
  expect(w.elapsedMs(s, T0 + 500_000)).toBe(100_000)
  w.resume(s, T0 + 500_000)
  expect(w.elapsedMs(s, T0 + 560_000)).toBe(160_000)
})

it('no inicia un descanso después de la última serie', () => {
  for (const i of [0, 1]) {
    s.current = i
    w.addSet(s, set, T0)
    w.addSet(s, set, T0)
  }
  expect(s.restEndsAt).toBeNull()
})

describe('sustituir', () => {
  it('reemplaza si no se hizo nada y conserva el ítem planificado', () => {
    w.substitute(s, exercise(3))
    expect(s.exercises).toHaveLength(2)
    expect(s.exercises[0]).toMatchObject({ routineItemId: uuid(101), exercise: { id: uuid(3) } })
    expect(s.exercises[0]!.plan).toMatchObject({ sets: 2, repsMin: 8, weightKg: null })
  })
  it('conserva las series hechas y agrega las que faltan', () => {
    w.addSet(s, set, T0)
    w.substitute(s, exercise(3, 'estabilidad'))
    expect(s.exercises.map((e) => [e.exercise.id, e.sets.length, e.plan.sets])).toEqual([
      [uuid(1), 1, 1],
      [uuid(3), 0, 1],
      [uuid(2), 0, 2],
    ])
    expect(s.current).toBe(1)
    expect(s.exercises[1]!.plan).toMatchObject({ repsMin: null, durationSeconds: 30 })
  })
  it('no pierde el dolor anotado aunque no haya series', () => {
    s.exercises[0]!.pain = 8
    w.substitute(s, exercise(3))
    expect(s.exercises[0]).toMatchObject({ pain: 8, exercise: { id: uuid(1) } })
    expect(s.exercises).toHaveLength(3)
  })
})

describe('terminar', () => {
  it('genera un envío que acepta la API', () => {
    w.addSet(s, set, T0 + 1000)
    w.pause(s, T0 + 10_000)
    w.finish(s, 6, T0 + 70_000)
    const input = w.toSaveInput(s)
    expect(saveSessionSchema.parse(input)).toEqual(input)
    expect(input).toMatchObject({ durationSeconds: 10, fatigue: 6 })
    expect(w.summarize(s)).toMatchObject({ setCount: 1, volumeKg: 400, durationSeconds: 10 })
  })
  it('tolera que el reloj se atrase', () => {
    w.addSet(s, set, T0)
    w.finish(s, null, T0 - 60_000)
    expect(saveSessionSchema.safeParse(w.toSaveInput(s)).success).toBe(true)
  })
})

it('compara con la última sesión anterior del mismo día', () => {
  const base = { ...w.summarize(s), startedAt: '2026-12-24T10:00:00.000Z' }
  const at = (id: string, startedAt: string, dayName = 'Día 1') => ({
    ...base,
    id,
    startedAt,
    dayName,
  })
  const history = [
    base,
    at('viejo', '2026-12-01T10:00:00.000Z'),
    at('anterior', '2026-12-17T10:00:00.000Z'),
    at('otro-dia', '2026-12-20T10:00:00.000Z', 'Día 2'),
    at('posterior', '2026-12-26T10:00:00.000Z'),
  ]
  expect(w.previousSession(base, history)?.id).toBe('anterior')
  expect(w.previousSession(base, [base])).toBeNull()
})

it('formatea tiempos y series', () => {
  expect([w.formatClock(65_000), w.formatClock(3_725_000)]).toEqual(['1:05', '1:02:05'])
  expect(w.formatSet({ ...set, weightKg: 22.5 })).toBe('10 × 22,5 kg')
  expect(w.formatSet({ ...set, weightKg: null })).toBe('10 reps')
  expect(w.formatSet({ reps: null, durationSeconds: 30, weightKg: null })).toBe('30 s')
})
