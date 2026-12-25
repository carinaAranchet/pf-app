import { createRoutineSchema, ROUTINE_TEMPLATES } from '@pf/shared'
import { expect, it } from 'vitest'
import { SEED_EXERCISES } from './exercises'

const slugs = new Set(SEED_EXERCISES.map((e) => e.slug))
const exerciseId = '00000000-0000-4000-8000-000000000001'

it('los ids de las plantillas son únicos', () => {
  expect(new Set(ROUTINE_TEMPLATES.map((t) => t.id)).size).toBe(ROUTINE_TEMPLATES.length)
})

it.each(ROUTINE_TEMPLATES)('la plantilla $id es válida y usa ejercicios del catálogo', (t) => {
  const used = t.days.flatMap((d) => d.items.map((i) => i.slug))
  expect(used.filter((s) => !slugs.has(s))).toEqual([])
  const input = {
    name: t.name,
    days: t.days.map((d) => ({
      name: d.name,
      items: d.items.map(({ slug: _slug, ...plan }) => ({ ...plan, exerciseId })),
    })),
  }
  expect(createRoutineSchema.safeParse(input).error).toBeUndefined()
})
