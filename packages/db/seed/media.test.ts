import { statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { SEED_EXERCISES } from './exercises'
import { listMedia, MEDIA_DIR } from './media'

const MAX_BYTES = 3 * 1024 * 1024

it('cada archivo corresponde a un ejercicio y es liviano', () => {
  const { media, problems } = listMedia()
  expect(problems).toEqual([])
  const slugs = SEED_EXERCISES.map((e) => e.slug)
  for (const [slug, { key }] of media) {
    expect(slugs, key).toContain(slug)
    expect(statSync(join(MEDIA_DIR, key)).size, `${key} pesa más de 3 MB`).toBeLessThan(MAX_BYTES)
  }
})

it('el material propio reemplaza a la ilustración y se avisa si hay dos', () => {
  const both = listMedia(['plancha.gif', 'plancha.pasos.webp', 'LEEME.md'])
  expect(both).toEqual({
    media: new Map([['plancha', { key: 'plancha.gif', credit: null }]]),
    problems: [],
  })
  expect(listMedia(['a.pasos.webp']).media.get('a')!.credit).toContain('CC BY-SA')
  expect(listMedia(['a.gif', 'a.mp4', 'Mi Foto.png']).problems).toHaveLength(2)
})
