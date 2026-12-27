import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.useRealTimers()
  vi.resetModules()
})

it('calcula la edad al validar y no al cargar el módulo (en Workers arranca en 1970)', async () => {
  vi.useFakeTimers({ now: 0 })
  vi.resetModules()
  const { updateProfileSchema } = await import('./profile')
  vi.setSystemTime(new Date('2026-12-27T12:00:00Z'))

  const valid = (birthYear: number | null) => updateProfileSchema.safeParse({ birthYear }).success
  expect(valid(1990)).toBe(true)
  expect(valid(2008)).toBe(true)
  expect(valid(null)).toBe(true)
  expect(valid(2009)).toBe(false)
  expect(valid(1925)).toBe(false)
})
