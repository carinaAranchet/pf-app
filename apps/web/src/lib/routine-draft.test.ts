import { createRoutineSchema, type ExerciseSummary, type Modality } from '@pf/shared'
import { describe, expect, it } from 'vitest'
import {
  draftProblem,
  draftToInput,
  emptyDraft,
  groupByBlock,
  moveInBlock,
  newItem,
  replaceExercise,
} from './routine-draft'

const exercise = (n: number, modality: Modality = 'fuerza'): ExerciseSummary => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  slug: `e${n}`,
  name: `E${n}`,
  primaryMuscle: 'core',
  secondaryMuscles: [],
  equipment: [],
  difficulty: 'principiante',
  modality,
  mediaKey: null,
  isFavorite: false,
  conflicts: [],
})

const items = [
  { id: 'c', block: 'calentamiento' },
  { id: 'p1', block: 'principal' },
  { id: 'p2', block: 'principal' },
  { id: 'p3', block: 'principal' },
] as const
const ids = (list: readonly { id: string }[]) => list.map((i) => i.id)

describe('moveInBlock', () => {
  it('mueve dentro del bloque sin tocar los demás', () => {
    expect(ids(moveInBlock(items, 'principal', 0, 2))).toEqual(['c', 'p2', 'p3', 'p1'])
    expect(ids(moveInBlock(items, 'principal', 2, 0))).toEqual(['c', 'p3', 'p1', 'p2'])
  })
  it('ignora movimientos fuera de rango', () => {
    expect(ids(moveInBlock(items, 'principal', 0, -1))).toEqual(ids(items))
    expect(ids(moveInBlock(items, 'principal', 2, 3))).toEqual(ids(items))
  })
})

it('agrupa sin bloques vacíos', () => {
  expect(groupByBlock(items).map((g) => g.block)).toEqual(['calentamiento', 'principal'])
})

describe('replaceExercise', () => {
  const original = { ...newItem(exercise(1)), sets: 5, weightKg: 40, notes: 'lento' }
  it('conserva las series y borra el peso', () => {
    const r = replaceExercise(original, exercise(2))
    expect(r).toMatchObject({ exerciseId: exercise(2).id, sets: 5, repsMin: 8, weightKg: null })
    expect(r.key).toBe(original.key)
  })
  it('usa valores nuevos si cambia la forma de medir', () => {
    const r = replaceExercise(original, exercise(3, 'estabilidad'))
    expect(r).toMatchObject({ repsMin: null, durationSeconds: 30, notes: 'lento' })
  })
})

it('valida el borrador y genera un input que acepta la API', () => {
  const draft = emptyDraft()
  expect(draftProblem(draft)).toContain('nombre')
  draft.name = ' Mi rutina '
  expect(draftProblem(draft)).toContain('ejercicio')
  draft.days[0]!.items.push(newItem(exercise(1)))
  expect(draftProblem(draft)).toBeNull()
  const input = draftToInput(draft)
  expect(createRoutineSchema.parse(input)).toEqual(input)
  expect(input.name).toBe('Mi rutina')
  expect(input.days[0]!.items[0]).not.toHaveProperty('exercise')
})
