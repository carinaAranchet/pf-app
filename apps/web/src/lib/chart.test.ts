import { expect, it } from 'vitest'
import { niceTicks } from './chart'

it('las marcas son redondas y cubren los valores', () => {
  expect(niceTicks(0, 7)).toEqual([0, 2, 4, 6, 8])
  expect(niceTicks(20, 27.5)).toEqual([20, 22, 24, 26, 28])
  expect(niceTicks(70.1, 70.5)).toEqual([70.1, 70.2, 70.3, 70.4, 70.5])
})

it('con un solo valor lo deja adentro del gráfico', () => {
  for (const value of [0, 1, 40]) {
    const ticks = niceTicks(value, value)
    expect(ticks.length).toBeGreaterThan(1)
    expect(ticks[0]).toBeLessThan(value)
    expect(ticks.at(-1)).toBeGreaterThan(value)
  }
})
