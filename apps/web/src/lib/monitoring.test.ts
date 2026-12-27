import { expect, it } from 'vitest'
import { cleanUrl } from './monitoring'

it('quita identificadores y parámetros de la dirección', () => {
  const id = '6f1c2a54-3b7e-4c1d-9a2b-1e2f3a4b5c6d'
  expect(cleanUrl(`https://pf.dev/asistente/${id}?r=${id}#x`)).toBe('https://pf.dev/asistente/:id')
})
