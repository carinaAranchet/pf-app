import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import TrendChart from './TrendChart.vue'

const points = [
  { x: 1, value: 20, tick: '1/12', label: '1 de diciembre' },
  { x: 2, value: 22.5, tick: '8/12', label: '8 de diciembre', detail: '8 reps' },
]

it('muestra el último valor y se recorre con el teclado', async () => {
  const chart = mount(TrendChart, {
    props: { kind: 'line', label: 'Peso máximo', points, format: (n: number) => `${n} kg` },
  })
  const slider = chart.get('[role=slider]')
  expect(slider.attributes('aria-valuetext')).toBe('8 de diciembre: 22.5 kg')
  await slider.trigger('keydown', { key: 'ArrowLeft' })
  expect(slider.attributes('aria-valuetext')).toBe('1 de diciembre: 20 kg')
  await slider.trigger('keydown', { key: 'ArrowLeft' })
  expect(slider.attributes('aria-valuenow')).toBe('1')
  expect(chart.findAll('tbody tr')).toHaveLength(2)
})

it('dibuja barras desde cero y la meta, también con semanas vacías', () => {
  const chart = mount(TrendChart, {
    props: {
      kind: 'bar',
      label: 'Días',
      points: [
        { ...points[0]!, value: 0 },
        { ...points[1]!, value: 2 },
      ],
      format: String,
      reference: { value: 3, label: 'Meta 3' },
    },
  })
  expect(chart.findAll('path')).toHaveLength(1)
  expect(chart.text()).toContain('Meta 3')
  expect(chart.html()).not.toContain('NaN')
})
