import { expect, it } from 'vitest'
import { SseParser } from './assistant'

it('arma los eventos aunque lleguen partidos', () => {
  const parser = new SseParser()
  expect(parser.push('data: {"a"')).toEqual([])
  expect(parser.push(':1}\n')).toEqual([])
  expect(parser.push('\ndata: dos\ndata: líneas\n\n: comentario\n\nda')).toEqual([
    '{"a":1}',
    'dos\nlíneas',
  ])
  expect(parser.push('ta: x\r\n\r\n')).toEqual(['x'])
})
