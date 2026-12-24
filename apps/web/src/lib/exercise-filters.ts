import {
  hasRequiredEquipment,
  MUSCLE_GROUP_LABELS,
  normalizeText,
  type Difficulty,
  type Equipment,
  type ExerciseSummary,
  type MuscleGroup,
} from '@pf/shared'

export interface ExerciseFilters {
  query: string
  muscle: MuscleGroup | null
  difficulty: Difficulty | null
  onlyCompatible: boolean
  onlyMyEquipment: boolean
  onlyFavorites: boolean
}

export const emptyFilters = (): ExerciseFilters => ({
  query: '',
  muscle: null,
  difficulty: null,
  onlyCompatible: false,
  onlyMyEquipment: false,
  onlyFavorites: false,
})

/** Filtra el catálogo en el cliente: es instantáneo y funciona con el catálogo ya cargado. */
export function filterExercises(
  exercises: readonly ExerciseSummary[],
  f: ExerciseFilters,
  userEquipment: readonly Equipment[],
): ExerciseSummary[] {
  const q = normalizeText(f.query)
  return exercises.filter((e) => {
    if (f.muscle && e.primaryMuscle !== f.muscle && !e.secondaryMuscles.includes(f.muscle)) {
      return false
    }
    if (f.difficulty && e.difficulty !== f.difficulty) return false
    if (f.onlyCompatible && e.conflicts.length > 0) return false
    if (f.onlyMyEquipment && !hasRequiredEquipment(e.equipment, userEquipment)) return false
    if (f.onlyFavorites && !e.isFavorite) return false
    if (q) {
      const haystack = normalizeText(
        [
          e.name,
          MUSCLE_GROUP_LABELS[e.primaryMuscle],
          ...e.secondaryMuscles.map((m) => MUSCLE_GROUP_LABELS[m]),
        ].join(' '),
      )
      if (!q.split(/\s+/).every((word) => haystack.includes(word))) return false
    }
    return true
  })
}

export function activeFilterCount(f: ExerciseFilters): number {
  return [f.muscle, f.difficulty, f.onlyCompatible, f.onlyMyEquipment, f.onlyFavorites].filter(
    Boolean,
  ).length
}
