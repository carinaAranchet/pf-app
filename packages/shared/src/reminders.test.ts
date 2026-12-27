import { describe, expect, it } from 'vitest'
import {
  formatDays,
  isQuiet,
  nextOccurrence,
  reminderInputSchema,
  reminderSettingsSchema,
  zonedTime,
} from './reminders'

const AR = 'America/Argentina/Buenos_Aires'
const next = (days: number[], time: string, after: string, tz = AR) =>
  nextOccurrence({ days, time }, tz, new Date(after)).toISOString()

describe('próximo aviso', () => {
  it('usa la hora y el día locales', () => {
    // Domingo 27/12 a las 22:00 en Argentina: en UTC ya es lunes.
    expect(next([7], '23:00', '2026-12-28T01:00:00Z')).toBe('2026-12-28T02:00:00.000Z')
    expect(next([1], '08:00', '2026-12-28T01:00:00Z')).toBe('2026-12-28T11:00:00.000Z')
  })
  it('a la hora exacta pasa al siguiente, aunque sea en una semana', () => {
    expect(next([1], '08:00', '2026-12-28T11:00:00Z')).toBe('2027-01-04T11:00:00.000Z')
  })
  it('respeta los cambios de horario', () => {
    const tz = 'America/New_York' // 14/03/2027: pasa de UTC-5 a UTC-4
    expect(next([6], '09:00', '2027-03-12T00:00:00Z', tz)).toBe('2027-03-13T14:00:00.000Z')
    expect(next([7], '09:00', '2027-03-13T20:00:00Z', tz)).toBe('2027-03-14T13:00:00.000Z')
    expect(zonedTime('2027-03-14', '00:00', tz).toISOString()).toBe('2027-03-14T05:00:00.000Z')
  })
})

it('el silencio puede cruzar la medianoche', () => {
  expect(['21:59', '22:00', '03:00', '08:00'].map((t) => isQuiet(t, '22:00', '08:00'))).toEqual([
    false,
    true,
    true,
    false,
  ])
  expect(isQuiet('14:00', '13:00', '15:00')).toBe(true)
  expect(isQuiet('14:00', null, null)).toBe(false)
})

it('valida y ordena', () => {
  const r = { type: 'agua', title: 'Agua', time: '09:30', days: [5, 1, 1], enabled: true }
  expect(reminderInputSchema.parse(r).days).toEqual([1, 5])
  expect(reminderInputSchema.safeParse({ ...r, days: [] }).success).toBe(false)
  expect(reminderInputSchema.safeParse({ ...r, time: '24:00' }).success).toBe(false)
  const s = { timeZone: AR, quietStart: '22:00', quietEnd: null, pausedUntil: null }
  expect(reminderSettingsSchema.safeParse(s).success).toBe(false)
  expect(reminderSettingsSchema.safeParse({ ...s, quietStart: null }).success).toBe(true)
  expect(
    reminderSettingsSchema.safeParse({ ...s, quietStart: null, timeZone: 'X/Y' }).success,
  ).toBe(false)
  expect([formatDays([1, 3]), formatDays([1, 2, 3, 4, 5, 6, 7])]).toEqual([
    'Lunes, miércoles',
    'Todos los días',
  ])
})
