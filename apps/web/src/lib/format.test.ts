import { expect, it } from 'vitest'
import { formatDuration, localDay, toNumber } from './format'

it('usa el día local, no el de UTC', () => {
  expect(localDay(new Date(2026, 11, 24, 23, 59))).toBe('2026-12-24')
  expect(localDay(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01')
})

it('formatea duraciones y lee números con coma', () => {
  expect([900, 3600, 4500].map(formatDuration)).toEqual(['15 min', '1 h', '1 h 15 min'])
  expect([toNumber(' '), toNumber('72,5'), toNumber('x')]).toEqual([null, 72.5, NaN])
})
