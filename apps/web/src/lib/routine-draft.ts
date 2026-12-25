import {
  defaultPlan,
  ROUTINE_BLOCKS,
  sortByBlock,
  type CreateRoutineInput,
  type ExerciseSummary,
  type RoutineBlock,
  type RoutineDetail,
  type RoutineItemInput,
} from '@pf/shared'

/** Ejercicio en edición. `key` identifica la fila en pantalla: el mismo ejercicio puede repetirse. */
export interface DraftItem extends RoutineItemInput {
  key: string
  exercise: ExerciseSummary
}
export interface DraftDay {
  key: string
  name: string
  items: DraftItem[]
}
export interface RoutineDraft {
  name: string
  days: DraftDay[]
}

let counter = 0
const newKey = () => `k${++counter}`

export const newDay = (number: number): DraftDay => ({
  key: newKey(),
  name: `Día ${number}`,
  items: [],
})

export const emptyDraft = (): RoutineDraft => ({ name: '', days: [newDay(1)] })

export function draftFromDetail(routine: RoutineDetail): RoutineDraft {
  return {
    name: routine.name,
    days: routine.days.map((d) => ({
      key: newKey(),
      name: d.name,
      items: d.items.map(({ id: _id, ...item }) => ({ ...item, key: newKey() })),
    })),
  }
}

export function draftToInput(draft: RoutineDraft): CreateRoutineInput {
  return {
    name: draft.name.trim(),
    days: draft.days.map((d) => ({
      name: d.name.trim(),
      items: d.items.map(({ key: _key, exercise: _exercise, ...item }) => ({
        ...item,
        notes: item.notes?.trim() || null,
      })),
    })),
  }
}

/** Primer problema que impide guardar, o null si está todo bien. */
export function draftProblem(draft: RoutineDraft): string | null {
  if (!draft.name.trim()) return 'Ponele un nombre a la rutina.'
  if (draft.days.some((d) => !d.name.trim())) return 'Ponele un nombre a cada día.'
  if (draft.days.every((d) => d.items.length === 0)) return 'Agregá al menos un ejercicio.'
  return null
}

export function newItem(exercise: ExerciseSummary): DraftItem {
  return { ...defaultPlan(exercise.modality), key: newKey(), exerciseId: exercise.id, exercise }
}

/** Agrupa por bloque, en orden de ejecución y sin bloques vacíos. */
export function groupByBlock<T extends { block: RoutineBlock }>(items: readonly T[]) {
  return ROUTINE_BLOCKS.map((block) => ({
    block,
    items: items.filter((i) => i.block === block),
  })).filter((g) => g.items.length > 0)
}

/** Mueve un ejercicio dentro de su bloque. Las posiciones son relativas al bloque. */
export function moveInBlock<T extends { block: RoutineBlock }>(
  items: readonly T[],
  block: RoutineBlock,
  from: number,
  to: number,
): T[] {
  const inBlock = items.filter((i) => i.block === block)
  const [moved] = inBlock.splice(from, 1)
  if (!moved || to < 0 || to > inBlock.length) return [...items]
  inBlock.splice(to, 0, moved)
  return sortByBlock([...items.filter((i) => i.block !== block), ...inBlock])
}

/**
 * Sustituye el ejercicio conservando el bloque y las notas. El peso se borra porque no es
 * trasladable; las series se conservan salvo que el nuevo se mida distinto (tiempo o repeticiones).
 */
export function replaceExercise(item: DraftItem, exercise: ExerciseSummary): DraftItem {
  const plan = defaultPlan(exercise.modality)
  const sameMeasure = (plan.durationSeconds === null) === (item.durationSeconds === null)
  return {
    ...item,
    ...(sameMeasure ? {} : plan),
    block: item.block,
    notes: item.notes,
    weightKg: null,
    exerciseId: exercise.id,
    exercise,
  }
}
