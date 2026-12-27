import type { Goal } from '@pf/shared'
import { describe, expect, it } from 'vitest'
import { goalPoints, goalSummary } from './goals'

const goal = (o: Partial<Goal>) =>
  ({ metric: 'manual', unit: 'km', startValue: 0, targetValue: 10, history: [], ...o }) as Goal
const TODAY = '2026-12-27' // domingo

describe('resumen de objetivos', () => {
  it('describe el avance según cómo se mide', () => {
    expect(goalSummary(goal({ current: null }), TODAY)).toBe('Meta: 10 km')
    expect(goalSummary(goal({ current: 7.5 }), TODAY)).toBe('7,5 de 10 km')
    expect(goalSummary(goal({ startValue: 20, current: 15 }), TODAY)).toBe('15 → 10 km')
    const days = ['2026-12-15', '2026-12-16', '2026-12-21', '2026-12-27']
    const history = days.map((date) => ({ date, value: 1 }))
    expect(goalSummary(goal({ metric: 'habit', targetValue: 2, history }), TODAY)).toBe(
      '2 de 2 días esta semana · 2 semanas seguidas',
    )
    expect(goalSummary(goal({ metric: 'habit', targetValue: 1 }), TODAY)).toBe(
      '0 de 1 día esta semana',
    )
  })

  it('deja un punto por día', () => {
    const history = [
      { date: '2026-12-01', value: 50 },
      { date: '2026-12-01', value: 40 },
      { date: '2026-12-03', value: 45 },
    ]
    expect(goalPoints(goal({ history }))).toEqual([history[0], history[2]])
  })
})
