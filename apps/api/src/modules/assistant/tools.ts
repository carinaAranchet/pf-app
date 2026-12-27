import {
  EQUIPMENT_LABELS,
  loadTrend,
  MEAL_TYPES,
  REMINDER_TYPES,
  ROUTINE_BLOCKS,
  type ExerciseDetail,
  type ExerciseLog,
  type RoutineDetail,
} from '@pf/shared'
import { ToolError, type Tool } from './agent'
import {
  draftChanges,
  draftGoal,
  draftMeal,
  draftReminder,
  draftRoutine,
  type Draft,
  type ProposalContext,
} from './proposals'

/** Datos que usan las tools. En producción salen de los servicios; en las pruebas son fijos. */
export interface ToolContext extends ProposalContext {
  routine: RoutineDetail | null
  localDay(iso: string): string
  getExercise(slug: string): Promise<ExerciseDetail>
  getHistory(exerciseId: string): Promise<ExerciseLog[]>
  getSessions(): Promise<object>
  /** Guarda la propuesta para mostrarla. Una nueva reemplaza a la anterior. */
  propose(draft: Draft): void
}

const PROPOSED = {
  ok: true,
  nota: 'El usuario ve la propuesta con los botones Confirmar y Descartar. Todavía NO se aplicó. Contala en una o dos frases, empezando con "Te propongo", y pedile que la confirme.',
}

const string = { type: 'string' }
const integer = { type: 'integer' }
const plan = {
  sets: integer,
  repsMin: {
    type: 'integer',
    description: 'No usar en ejercicios de sostener una posición, como las planchas: usar seconds',
  },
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
    if (!found) throw new ToolError('No existe ese slug. Usá los de la lista de ejercicios.')
    return found
  }

  const tools: Tool[] = [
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
      async run() {
        const names = ctx.catalog.filter((e) => ctx.painful.has(e.id)).map((e) => e.name)
        return {
          // Va primero y en palabras: entre los números, el modelo puede pasarlo por alto (RN-011).
          ...(names.length && {
            IMPORTANTE: `Anotó dolor de 7 o más la última vez en: ${names.join(', ')}. Mencionalo y sugerí parar ese ejercicio y consultar a un profesional.`,
          }),
          ...(await ctx.getSessions()),
        }
      },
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
      description: 'Propone una rutina nueva completa. Usá solo slugs de la lista de ejercicios.',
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

  tools.push(
    {
      name: 'proposeGoal',
      description:
        'Propone un objetivo o hábito. No sirve para bajar de peso ni para medidas corporales.',
      status: 'Preparando el objetivo…',
      parameters: object(
        {
          title: string,
          metric: {
            type: 'string',
            enum: ['habit', 'exercise_weight', 'sessions', 'manual'],
            description:
              'habit: días por semana; exercise_weight: kg en un ejercicio; sessions: total de entrenamientos; manual: otra medida, con unit',
          },
          target: { type: 'number', description: 'En habit, de 1 a 7' },
          start: { type: 'number', description: 'Valor actual, si se conoce' },
          unit: { type: 'string', description: 'Solo en manual: km, minutos…' },
          exercise: { type: 'string', description: 'Slug, solo en exercise_weight' },
          targetDate: { type: 'string', description: 'AAAA-MM-DD, si dijo una fecha' },
        },
        ['title', 'metric', 'target'],
      ),
      async run(args) {
        ctx.propose(draftGoal(ctx, args))
        return PROPOSED
      },
    },
    {
      name: 'proposeMeal',
      description: 'Propone anotar una comida que el usuario cuenta que ya comió.',
      status: 'Anotando la comida…',
      parameters: object(
        {
          type: { type: 'string', enum: MEAL_TYPES },
          description: { type: 'string', description: 'Alimentos y cantidades, como los dijo' },
          date: { type: 'string', description: 'AAAA-MM-DD, si no fue hoy' },
        },
        ['type', 'description'],
      ),
      async run(args) {
        ctx.propose(draftMeal(ctx, args))
        return PROPOSED
      },
    },
    {
      name: 'proposeReminder',
      description: 'Propone un recordatorio semanal.',
      status: 'Preparando el recordatorio…',
      parameters: object(
        {
          type: { type: 'string', enum: REMINDER_TYPES },
          title: string,
          time: { type: 'string', description: 'HH:MM, de 00:00 a 23:59' },
          days: { type: 'array', items: integer, description: '1 = lunes … 7 = domingo' },
        },
        ['type', 'title', 'time', 'days'],
      ),
      async run(args) {
        ctx.propose(draftReminder(args))
        return PROPOSED
      },
    },
  )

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
