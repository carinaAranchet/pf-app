import { expect, it } from 'vitest'
import { parseRichText } from './rich-text'

it('separa párrafos, listas y negrita', () => {
  expect(parseRichText('Hola **vos**\nsigue\n\n- uno\n\n- dos\n1. tres')).toEqual([
    {
      type: 'paragraph',
      lines: [
        [
          { text: 'Hola ', bold: false },
          { text: 'vos', bold: true },
        ],
        [{ text: 'sigue', bold: false }],
      ],
    },
    {
      type: 'list',
      ordered: false,
      items: [[{ text: 'uno', bold: false }], [{ text: 'dos', bold: false }]],
    },
    { type: 'list', ordered: true, items: [[{ text: 'tres', bold: false }]] },
  ])
})

it('deja como texto el HTML y la negrita sin cerrar', () => {
  expect(parseRichText('<b>x</b> **a')).toEqual([
    { type: 'paragraph', lines: [[{ text: '<b>x</b> **a', bold: false }]] },
  ])
})
