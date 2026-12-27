import {
  EQUIPMENT_LABELS,
  hasRequiredEquipment,
  loadTrend,
  MODALITIES,
  MUSCLE_GROUPS,
  normalizeText,
  ROUTINE_BLOCKS,
  type ExerciseDetail,
  type ExerciseLog,
  type RoutineDetail,
} from '@pf/shared'
import { ToolError, type Tool } from './agent'
import { draftChanges, draftRoutine, type Draft, type ProposalContext } from './proposals'

/** Datos que usan las tools. En producción salen de los servicios; en las pruebas son fijos. */
export interface ToolContext extends ProposalContext {
  routine: RoutineDetail | null
  localDay(iso: string): string
  getExercise(slug: string): Promise<ExerciseDetail>
  getHistory(exerciseId: string): Promise<ExerciseLog[]>
  getSessions(): Promise<unknown>
  /** Guarda la propuesta para mostrarla. Una nueva reemplaza a la anterior. */
  propose(draft: Draft): void
}

const SEARCH_LIMIT = 8
const PROPOSED = {
  ok: true,
  nota: 'El usuario ve la propuesta con los botones Confirmar y Descartar. Todavía NO se aplicó: explicala en una o dos frases y pedile que la revise.',
}

const string = { type: 'string' }
const integer = { type: 'integer' }
const plan = {
  sets: integer,
  repsMin: integer,
  repsMax: integer,
  seconds: { type: 'integer', description: 'Por serie, si se mide por tiempo' },
  weightKg: { type: 'number' },
  restSeconds: integer,
}
const object = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
})

export function createTools(ctx: ToolContext): Tool[] {
  const bySlug = (slug: unknown) => {
    const found = ctx.catalog.find((e) => e.slug === slug)
    if (!found) throw new ToolError('No existe ese slug. Buscalo con searchExercises.')
    return found
  }

  const tools: Tool[] = [
    {
      name: 'searchExercises',
      description:
        'Busca en el catálogo ejercicios compatibles con las restricciones y el equipamiento del usuario.',
      status: 'Buscando ejercicios…',
      parameters: object({
        query: { type: 'string', description: 'Parte del nombre' },
        muscle: { type: 'string', enum: MUSCLE_GROUPS },
        modality: { type: 'string', enum: MODALITIES },
      }),
      async run(args) {
        const query = typeof args.query === 'string' ? normalizeText(args.query) : ''
        const matches = ctx.catalog.filter(
          (e) =>
            (!query || normalizeText(e.name).includes(query)) &&
            (!args.muscle ||
              e.primaryMuscle === args.muscle ||
              e.secondaryMuscles.includes(args.muscle as never)) &&
            (!args.modality || e.modality === args.modality),
        )
        const compatible = matches.filter((e) => !e.conflicts.length)
        const usable = compatible.filter((e) => hasRequiredEquipment(e.equipment, ctx.equipment))
        // Primero los que trabajan ese músculo como principal.
        usable.sort(
          (a, b) =>
            Number(b.primaryMuscle === args.muscle) - Number(a.primaryMuscle === args.muscle),
        )
        return {
          ejercicios: usable.slice(0, SEARCH_LIMIT).map((e) => ({
            slug: e.slug,
            nombre: e.name,
            musculo: e.primaryMuscle,
            modalidad: e.modality,
            dificultad: e.difficulty,
          })),
          descartadosPorRestricciones: matches.length - compatible.length,
          descartadosPorEquipamiento: compatible.length - usable.length,
        }
      },
    },
    {
      name: 'getExerciseDetails',
      description: 'Técnica, errores, precauciones y alternativas compatibles de un ejercicio.',
      status: 'Leyendo la ficha del ejercicio…',
      parameters: object({ slug: string }, ['slug']),
      async run(args) {
        const e = await ctx.getExercise(bySlug(args.slug).slug)
        return {
          nombre: e.name,
          descripcion: e.description,
          instrucciones: e.instructions,
          errores: e.commonMistakes,
          precauciones: e.precautions,
          equipamiento: e.equipment.map((x) => EQUIPMENT_LABELS[x]),
          incompatibleConSusRestricciones: e.conflicts.length > 0,
          alternativas: e.alternatives
            .filter((a) => !a.conflicts.length)
            .map((a) => ({ slug: a.slug, nombre: a.name })),
        }
      },
    },
    {
      name: 'getWorkoutHistory',
      description:
        'Últimos entrenamientos, con esfuerzo, fatiga y dolor anotados, y cumplimiento de la meta semanal. Sirve para hablar de actividad y recuperación.',
      status: 'Revisando tus entrenamientos…',
      parameters: object({}),
      run: () => ctx.getSessions(),
    },
    {
      name: 'getExerciseProgress',
      description: 'Evolución de la carga del usuario en un ejercicio.',
      status: 'Mirando tu evolución…',
      parameters: object({ slug: string }, ['slug']),
      async run(args) {
        const exercise = bySlug(args.slug)
        const { metric, points } = loadTrend(await ctx.getHistory(exercise.id))
        if (!points.length) return { nota: 'Todavía no registró este ejercicio.' }
        return {
          medida: { weight: 'peso máximo en kg', reps: 'repeticiones', time: 'segundos' }[metric],
          registros: points.slice(-10).map((p) => ({
            fecha: ctx.localDay(p.date),
            valor: p.value,
            repeticiones: p.best.reps,
          })),
          dolorAltoLaUltimaVez: ctx.painful.has(exercise.id),
        }
      },
    },
    {
      name: 'proposeRoutine',
      description:
        'Propone una rutina nueva completa. Usá solo slugs obtenidos con searchExercises.',
      status: 'Armando la rutina…',
      parameters: object(
        {
          name: string,
          days: {
            type: 'array',
            items: object(
              {
                name: string,
                exercises: {
                  type: 'array',
                  items: object(
                    { slug: string, block: { type: 'string', enum: ROUTINE_BLOCKS }, ...plan },
                    ['slug'],
                  ),
                },
              },
              ['name', 'exercises'],
            ),
          },
        },
        ['name', 'days'],
      ),
      async run(args) {
        ctx.propose(draftRoutine(ctx, args))
        return PROPOSED
      },
    },
  ]

  const { routine } = ctx
  if (routine) {
    tools.push({
      name: 'proposeRoutineChanges',
      description: 'Propone cambios en la rutina actual del usuario.',
      status: 'Preparando los cambios…',
      parameters: object(
        {
          changes: {
            type: 'array',
            items: object(
              {
                action: { type: 'string', enum: ['add', 'remove', 'replace', 'update'] },
                day: { type: 'integer', description: 'Número de día, desde 1' },
                exercise: { type: 'string', description: 'Slug del ejercicio a tocar o agregar' },
                newExercise: { type: 'string', description: 'Solo en replace: slug del nuevo' },
                ...plan,
              },
              ['action', 'day', 'exercise'],
            ),
          },
        },
        ['changes'],
      ),
      async run(args) {
        ctx.propose(draftChanges(ctx, routine, args))
        return PROPOSED
      },
    })
  }
  return tools
}
