import { describe, expect, it } from 'vitest'
import {
  goalInputSchema,
  habitStatus,
  isReached,
  progressPercent,
  weightGoalIssue,
  type GoalInput,
} from './goals'

const goal = (o: Partial<GoalInput> = {}): GoalInput => ({
  title: 'Correr',
  category: 'resistencia',
  metric: 'manual',
  unit: 'km',
  exerciseId: null,
  measurement: null,
  startValue: 2,
  targetValue: 10,
  startDate: '2026-12-01',
  targetDate: null,
  milestones: [],
  ...o,
})
const issue = (o: Partial<GoalInput>) =>
  goalInputSchema.safeParse(goal(o)).error?.issues[0]?.path[0]

describe('validación', () => {
  it('acepta metas que suben o bajan, con metas intermedias', () => {
    expect(issue({ milestones: [5, 8] })).toBeUndefined()
    expect(issue({ startValue: 10, targetValue: 2, milestones: [5] })).toBeUndefined()
  })
  it.each([
    ['milestones', { milestones: [10] }],
    ['milestones', { milestones: [5, 5] }],
    ['targetValue', { targetValue: 2 }],
    ['targetDate', { targetDate: '2026-12-01' }],
    ['unit', { unit: null }],
    ['unit', { metric: 'sessions', startValue: 0 }],
    ['exerciseId', { metric: 'exercise_weight', unit: null }],
    ['measurement', { metric: 'measurement', unit: null }],
    ['targetValue', { metric: 'habit', unit: null, startValue: 0, targetValue: 8 }],
  ] as [string, Partial<GoalInput>][])('rechaza %s', (path, o) => expect(issue(o)).toBe(path))
})

it('calcula el avance en los dos sentidos', () => {
  expect(progressPercent(2, 10, 6)).toBe(50)
  expect(progressPercent(80, 70, 75)).toBe(50)
  expect(progressPercent(80, 70, 85)).toBe(0)
  expect(progressPercent(80, 70, 60)).toBe(100)
  expect(progressPercent(2, 10, null)).toBe(0)
  expect(isReached({ startValue: 80, targetValue: 70, current: 74 }, 75)).toBe(true)
  expect(isReached({ startValue: 2, targetValue: 10, current: 4 }, 5)).toBe(false)
})

it('cuenta la racha de un hábito', () => {
  // Domingo 27/12/2026. Semanas del 7, 14 y 21.
  const days = ['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-16', '2026-12-22']
  expect(habitStatus(days, '2026-12-27', 2)).toEqual({ thisWeek: 1, streak: 2, doneToday: false })
  expect(habitStatus([...days, '2026-12-27'], '2026-12-27', 2)).toEqual({
    thisWeek: 2,
    streak: 3,
    doneToday: true,
  })
  expect(habitStatus([], '2026-12-27', 2)).toEqual({ thisWeek: 0, streak: 0, doneToday: false })
})

describe('límites de peso (RN-012)', () => {
  const weight = (o: Partial<GoalInput>, height: number | null = 170) =>
    weightGoalIssue(
      goal({ measurement: 'weightKg', startValue: 80, targetValue: 76, ...o }),
      height,
    )
  it('acepta un cambio gradual', () => {
    expect(weight({})).toBeNull()
    expect(weight({ targetValue: 72 })).toBeNull()
    expect(weight({ targetDate: '2027-01-05' })).toBeNull()
  })
  it('rechaza bajar demasiado, muy rápido o por debajo de un peso saludable', () => {
    expect(weight({ targetValue: 65 })).toContain('72 kg')
    expect(weight({ targetDate: '2027-01-04' })).toContain('05/01/2027')
    expect(weight({ startValue: 56, targetValue: 52 })).toContain('54 kg')
    expect(weight({ startValue: 56, targetValue: 52 }, null)).toBeNull()
    expect(weight({ targetValue: 84, targetDate: '2027-01-05' })).toContain('muy rápido')
  })
  it('no toca las demás medidas', () => {
    expect(weight({ measurement: 'waistCm', targetValue: 60 })).toBeNull()
  })
})
