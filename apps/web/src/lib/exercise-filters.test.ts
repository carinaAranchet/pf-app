import type { ExerciseSummary } from '@pf/shared'
import { describe, expect, it } from 'vitest'
import { emptyFilters, filterExercises } from './exercise-filters'

const base: Omit<ExerciseSummary, 'id' | 'slug' | 'name'> = {
  primaryMuscle: 'core',
  secondaryMuscles: [],
  equipment: [],
  difficulty: 'principiante',
  modality: 'estabilidad',
  mediaKey: null,
  isFavorite: false,
  conflicts: [],
}

const list: ExerciseSummary[] = [
  { ...base, id: '1', slug: 'plancha', name: 'Plancha frontal' },
  {
    ...base,
    id: '2',
    slug: 'peso-muerto',
    name: 'Peso muerto con barra',
    primaryMuscle: 'cuerpo_completo',
    secondaryMuscles: ['gluteos'],
    equipment: ['barra'],
    difficulty: 'avanzado',
    conflicts: [{ bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'estricta' }],
  },
  {
    ...base,
    id: '3',
    slug: 'elevacion-talones',
    name: 'Elevación de talones',
    primaryMuscle: 'pantorrillas',
    isFavorite: true,
  },
]

const slugs = (r: ExerciseSummary[]) => r.map((e) => e.slug)

describe('filterExercises', () => {
  it('busca sin importar tildes ni mayúsculas', () => {
    expect(slugs(filterExercises(list, { ...emptyFilters(), query: 'ELEVACION' }, []))).toEqual([
      'elevacion-talones',
    ])
  })

  it('busca también por grupo muscular', () => {
    expect(slugs(filterExercises(list, { ...emptyFilters(), query: 'glúteos' }, []))).toEqual([
      'peso-muerto',
    ])
  })

  it('el filtro de músculo incluye los secundarios', () => {
    expect(slugs(filterExercises(list, { ...emptyFilters(), muscle: 'gluteos' }, []))).toEqual([
      'peso-muerto',
    ])
  })

  it('"solo compatibles" oculta los que chocan con restricciones', () => {
    expect(
      slugs(filterExercises(list, { ...emptyFilters(), onlyCompatible: true }, [])),
    ).not.toContain('peso-muerto')
  })

  it('"con mi equipamiento" respeta lo que tiene el usuario', () => {
    expect(
      slugs(filterExercises(list, { ...emptyFilters(), onlyMyEquipment: true }, [])),
    ).not.toContain('peso-muerto')
    expect(
      slugs(filterExercises(list, { ...emptyFilters(), onlyMyEquipment: true }, ['barra'])),
    ).toContain('peso-muerto')
  })

  it('filtra favoritos', () => {
    expect(slugs(filterExercises(list, { ...emptyFilters(), onlyFavorites: true }, []))).toEqual([
      'elevacion-talones',
    ])
  })
})
