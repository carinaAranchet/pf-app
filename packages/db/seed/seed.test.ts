import {
  BODY_ZONES,
  DIFFICULTIES,
  EQUIPMENT,
  MODALITIES,
  MUSCLE_GROUPS,
  RESTRICTION_TYPES,
} from '@pf/shared'
import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from './exercises'
import { validateSeed } from './validate'

describe('catálogo inicial', () => {
  it('no tiene errores de consistencia', () => {
    expect(validateSeed(SEED_EXERCISES)).toEqual([])
  })

  it('usa solo valores válidos de la taxonomía', () => {
    for (const e of SEED_EXERCISES) {
      expect(MUSCLE_GROUPS).toContain(e.primaryMuscle)
      for (const m of e.secondaryMuscles ?? []) expect(MUSCLE_GROUPS).toContain(m)
      for (const q of e.equipment ?? []) expect(EQUIPMENT).toContain(q)
      expect(DIFFICULTIES).toContain(e.difficulty)
      expect(MODALITIES).toContain(e.modality)
      for (const [zone, type] of e.contraindications ?? []) {
        expect(BODY_ZONES).toContain(zone)
        expect(RESTRICTION_TYPES).toContain(type)
      }
    }
  })

  it('tiene ejercicios compatibles con una restricción lumbar frecuente', () => {
    const safe = SEED_EXERCISES.filter(
      (e) =>
        e.primaryMuscle === 'core' &&
        !(e.contraindications ?? []).some(([zone]) => zone === 'lumbar'),
    )
    expect(safe.length).toBeGreaterThanOrEqual(2)
  })

  it('el validador detecta alternativas inexistentes', () => {
    expect(
      validateSeed([
        {
          slug: 'a',
          name: 'A',
          description: '',
          primaryMuscle: 'core',
          difficulty: 'principiante',
          modality: 'fuerza',
          instructions: ['x'],
          commonMistakes: ['y'],
          alternatives: ['no-existe'],
        },
      ]),
    ).toEqual(['a: la alternativa "no-existe" no existe'])
  })
})
