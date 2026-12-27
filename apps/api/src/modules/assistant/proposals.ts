import {
  createRoutineSchema,
  defaultPlan,
  formatPlan,
  hasRequiredEquipment,
  EQUIPMENT_LABELS,
  ROUTINE_BLOCKS,
  routineItemInputSchema,
  type AssistantActionKind,
  type CreateRoutineInput,
  type Equipment,
  type ExerciseSummary,
  type RoutineBlock,
  type RoutineDetail,
  type RoutineItemInput,
  type UpdateRoutineInput,
} from '@pf/shared'
import { ToolError } from './agent'

/**
 * Arma las propuestas de la IA y las valida. El modelo no puede saltear estas reglas: un ejercicio
 * incompatible con una restricción nunca llega a proponerse (RN-001).
 */
export interface Draft {
  kind: AssistantActionKind
  title: string
  changes: string[]
  payload: CreateRoutineInput | { routineId: string; input: UpdateRoutineInput }
}

export interface ProposalContext {
  catalog: readonly ExerciseSummary[]
  equipment: readonly Equipment[]
  /** Ejercicios con dolor alto la última vez: no se les sube la carga (RN-011). */
  painful: ReadonlySet<string>
}

type Args = Record<string, unknown>
type Plan = Omit<RoutineItemInput, 'exerciseId'>

/** Los modelos a veces mandan null, "" o el número como texto. */
function number(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  const n = Number(value)
  if (!Number.isFinite(n)) throw new ToolError(`"${String(value)}" no es un número.`)
  return n
}
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
function list(value: unknown, name: string): Args[] {
  if (!Array.isArray(value) || value.length === 0) throw new ToolError(`Falta "${name}".`)
  return value.map((v) => (typeof v === 'object' && v !== null ? (v as Args) : {}))
}

function usableExercise(ctx: ProposalContext, slug: string): ExerciseSummary {
  const exercise = ctx.catalog.find((e) => e.slug === slug)
  if (!exercise) {
    throw new ToolError(`"${slug}" no está en el catálogo. Usá los de la lista de ejercicios.`)
  }
  if (exercise.conflicts.length) {
    throw new ToolError(
      `${exercise.name} no es compatible con las restricciones del usuario. Elegí otro.`,
    )
  }
  if (!hasRequiredEquipment(exercise.equipment, ctx.equipment)) {
    const missing = exercise.equipment.filter((e) => !ctx.equipment.includes(e))
    const names = missing.map((e) => EQUIPMENT_LABELS[e]).join(', ')
    throw new ToolError(`${exercise.name} necesita ${names} y el usuario no lo tiene. Elegí otro.`)
  }
  return exercise
}

/** Desde acá, las "repeticiones" de un ejercicio que se mide por tiempo son segundos. */
const REPS_AS_SECONDS = 20

/** Aplica sobre `base` solo los valores que indicó el modelo. */
function planFrom(base: Plan, args: Args): Plan {
  const plan = { ...base }
  let reps = number(args.repsMin) ?? number(args.repsMax)
  let seconds = number(args.seconds)
  // Se mide por repeticiones o por tiempo; si mandó ambos, vale la medida que ya tenía.
  if (reps !== undefined && seconds !== undefined) {
    if (base.durationSeconds === null) seconds = undefined
    else reps = undefined
  }
  // Los modelos escriben "plancha 3 × 20–30" en repeticiones. "Dead bug 3 × 8–10" sí lo son.
  const top = Math.max(reps ?? 0, number(args.repsMax) ?? 0)
  if (reps !== undefined && base.durationSeconds !== null && top >= REPS_AS_SECONDS) {
    seconds = top
    reps = undefined
  }
  if (reps !== undefined) {
    plan.repsMin = reps
    plan.repsMax = Math.max(reps, number(args.repsMax) ?? reps)
    plan.durationSeconds = null
  } else if (seconds !== undefined) {
    plan.durationSeconds = seconds
    plan.repsMin = plan.repsMax = null
  }
  plan.sets = number(args.sets) ?? plan.sets
  plan.weightKg = number(args.weightKg) ?? plan.weightKg
  plan.restSeconds = number(args.restSeconds) ?? plan.restSeconds
  const block = text(args.block) as RoutineBlock
  if (ROUTINE_BLOCKS.includes(block)) plan.block = block
  return plan
}

function toItem(exercise: { id: string; name: string }, plan: Plan): RoutineItemInput {
  const parsed = routineItemInputSchema.safeParse({ ...plan, exerciseId: exercise.id })
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!
    throw new ToolError(`${exercise.name}: ${issue.path.join('.')}: ${issue.message}`)
  }
  return parsed.data
}

function checkRoutine(input: unknown): CreateRoutineInput {
  const parsed = createRoutineSchema.safeParse(input)
  if (parsed.success) return parsed.data
  const issue = parsed.error.issues[0]!
  throw new ToolError(`${issue.path.join('.')}: ${issue.message}`)
}

/** Rutina nueva completa (RF-045). */
export function draftRoutine(ctx: ProposalContext, args: Args): Draft {
  const changes: string[] = []
  const days = list(args.days, 'days').map((day, i) => {
    const name = text(day.name) || `Día ${i + 1}`
    const lines: string[] = []
    const items = list(day.exercises, `days[${i}].exercises`).map((raw) => {
      const exercise = usableExercise(ctx, text(raw.slug))
      const item = toItem(exercise, planFrom(defaultPlan(exercise.modality), raw))
      lines.push(`${exercise.name} (${formatPlan({ ...item, restSeconds: 0 })})`)
      return item
    })
    changes.push(`${name}: ${lines.join(', ')}`)
    return { name, items }
  })
  const input = checkRoutine({ name: text(args.name) || 'Mi rutina', days })
  return {
    kind: 'create_routine',
    title: `Crear la rutina “${input.name}”`,
    changes,
    payload: input,
  }
}

/** Cambios sobre la rutina que sigue el usuario (RF-046). */
export function draftChanges(ctx: ProposalContext, routine: RoutineDetail, args: Args): Draft {
  const days = routine.days.map((d) => ({
    name: d.name,
    items: d.items.map(({ id: _id, ...item }) => item),
  }))
  const changes = list(args.changes, 'changes').map((change) => {
    const day = days[(number(change.day) ?? 0) - 1]
    if (!day) throw new ToolError(`La rutina tiene ${days.length} días: indicá "day" desde 1.`)
    const action = text(change.action)
    const slug = text(change.exercise)

    if (action === 'add') {
      const exercise = usableExercise(ctx, slug)
      const plan = toItem(exercise, planFrom(defaultPlan(exercise.modality), change))
      day.items.push({ ...plan, exercise })
      return `${day.name}: agregar ${exercise.name} (${formatPlan(plan)})`
    }

    const index = day.items.findIndex((i) => i.exercise.slug === slug)
    const item = day.items[index]
    if (!item) {
      const slugs = day.items.map((i) => i.exercise.slug).join(', ')
      throw new ToolError(`"${slug}" no está en ${day.name}. Tiene: ${slugs || 'ninguno'}.`)
    }
    switch (action) {
      case 'remove':
        day.items.splice(index, 1)
        return `${day.name}: quitar ${item.exercise.name}`
      case 'replace': {
        const exercise = usableExercise(ctx, text(change.newExercise))
        const fresh = defaultPlan(exercise.modality)
        const sameMeasure = (fresh.durationSeconds === null) === (item.durationSeconds === null)
        // El peso era para el otro ejercicio: no se traslada.
        const base = { ...(sameMeasure ? item : fresh), block: item.block, weightKg: null }
        const plan = toItem(exercise, planFrom({ ...base, notes: null }, change))
        day.items[index] = { ...plan, exercise }
        return `${day.name}: reemplazar ${item.exercise.name} por ${exercise.name} (${formatPlan(plan)})`
      }
      case 'update': {
        const plan = toItem(item.exercise, planFrom(item, change))
        const raises = (plan.weightKg ?? 0) > (item.weightKg ?? 0)
        if (raises && ctx.painful.has(item.exerciseId)) {
          throw new ToolError(
            `El usuario anotó dolor alto en ${item.exercise.name}: no se le puede subir la carga.`,
          )
        }
        if (formatPlan(plan) === formatPlan(item)) {
          throw new ToolError(`${item.exercise.name} ya está así: indicá qué valor cambia.`)
        }
        day.items[index] = { ...plan, exercise: item.exercise }
        return `${day.name}: ${item.exercise.name}, de ${formatPlan(item)} a ${formatPlan(plan)}`
      }
      default:
        throw new ToolError('"action" tiene que ser add, remove, replace o update.')
    }
  })
  const input = checkRoutine({ name: routine.name, days })
  return {
    kind: 'update_routine',
    title: `Cambiar la rutina “${routine.name}”`,
    changes,
    payload: { routineId: routine.id, input: { ...input, baseVersion: routine.currentVersion } },
  }
}
