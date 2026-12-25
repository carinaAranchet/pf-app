import { describe, expect, it } from 'vitest'
import {
  createRoutineSchema,
  defaultPlan,
  estimateDayMinutes,
  formatPlan,
  MODALITIES,
  routineItemInputSchema,
  sortByBlock,
} from './index'

const exerciseId = '00000000-0000-4000-8000-000000000001'
const item = { exerciseId, ...defaultPlan('fuerza') }

describe('routineItemInputSchema', () => {
  it.each(MODALITIES)('acepta los valores iniciales de %s', (m) => {
    expect(routineItemInputSchema.safeParse({ exerciseId, ...defaultPlan(m) }).success).toBe(true)
  })

  it.each([
    ['repeticiones y tiempo a la vez', { durationSeconds: 30 }],
    ['ni repeticiones ni tiempo', { repsMin: null, repsMax: null }],
    ['un rango incompleto', { repsMax: null }],
    ['un rango invertido', { repsMin: 12, repsMax: 8 }],
    ['cero series', { sets: 0 }],
    ['peso negativo', { weightKg: -1 }],
  ])('rechaza %s', (_name, patch) => {
    expect(routineItemInputSchema.safeParse({ ...item, ...patch }).success).toBe(false)
  })
})

it('una rutina necesita nombre y al menos un día', () => {
  expect(
    createRoutineSchema.safeParse({ name: ' ', days: [{ name: 'A', items: [] }] }).success,
  ).toBe(false)
  expect(createRoutineSchema.safeParse({ name: 'R', days: [] }).success).toBe(false)
  expect(
    createRoutineSchema.safeParse({ name: 'R', days: [{ name: 'A', items: [] }] }).success,
  ).toBe(true)
})

it('ordena por bloque sin alterar el orden interno', () => {
  const sorted = sortByBlock([
    { id: 1, block: 'principal' },
    { id: 2, block: 'elongacion' },
    { id: 3, block: 'principal' },
    { id: 4, block: 'calentamiento' },
  ] as const)
  expect(sorted.map((i) => i.id)).toEqual([4, 1, 3, 2])
})

it('describe lo planificado', () => {
  expect(formatPlan({ ...item, weightKg: 22.5 })).toBe('3 × 8–12 · 22,5 kg · descanso 1:30 min')
  expect(formatPlan({ ...item, repsMin: 5, repsMax: 5, restSeconds: 0 })).toBe('3 × 5')
  expect(formatPlan(defaultPlan('estabilidad'))).toBe('3 × 30 s · descanso 45 s')
})

it('estima la duración del día', () => {
  expect(estimateDayMinutes([])).toBe(0)
  // 3 × 48 s + 2 × 90 s = 324 s
  expect(estimateDayMinutes([item])).toBe(5)
})
