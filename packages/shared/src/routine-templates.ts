import type { Difficulty } from './catalog'
import type { RoutineItemInput } from './routines'

/**
 * Plantillas iniciales. Usan el `slug` del catálogo; un test de packages/db verifica que existan.
 * ⚠ BORRADOR: series, repeticiones y descansos deben ser revisados por un profesional.
 */
export interface RoutineTemplateItem extends Omit<RoutineItemInput, 'exerciseId'> {
  slug: string
}
export interface RoutineTemplate {
  id: string
  name: string
  description: string
  level: Difficulty
  days: { name: string; items: RoutineTemplateItem[] }[]
}

type Block = RoutineItemInput['block']
const empty = { repsMin: null, repsMax: null, durationSeconds: null, weightKg: null, notes: null }

const reps = (
  slug: string,
  sets: number,
  repsMin: number,
  repsMax: number,
  restSeconds: number,
  block: Block = 'principal',
): RoutineTemplateItem => ({ ...empty, slug, block, sets, repsMin, repsMax, restSeconds })

const time = (
  slug: string,
  sets: number,
  durationSeconds: number,
  restSeconds: number,
  block: Block = 'principal',
): RoutineTemplateItem => ({ ...empty, slug, block, sets, durationSeconds, restSeconds })

export const ROUTINE_TEMPLATES: readonly RoutineTemplate[] = [
  {
    id: 'casa-sin-equipo',
    name: 'En casa, casi sin equipo',
    description: 'Cuerpo completo con tu propio peso. Solo necesitás una colchoneta.',
    level: 'principiante',
    days: [
      {
        name: 'Día A',
        items: [
          reps('gato-camello', 1, 8, 10, 0, 'movilidad'),
          reps('sentadilla-peso-corporal', 3, 10, 15, 60),
          reps('flexiones', 3, 5, 10, 75),
          reps('puente-gluteos', 3, 12, 15, 60),
          time('plancha', 3, 20, 45),
        ],
      },
      {
        name: 'Día B',
        items: [
          reps('gato-camello', 1, 8, 10, 0, 'movilidad'),
          reps('zancada-alternada', 3, 8, 12, 75),
          reps('elevacion-talones', 3, 12, 20, 45),
          reps('bird-dog', 3, 8, 10, 45),
          reps('dead-bug', 3, 8, 10, 45),
        ],
      },
    ],
  },
  {
    id: 'mancuernas-3-dias',
    name: 'Mancuernas, 3 días',
    description: 'Cuerpo completo repartido en la semana, con mancuernas, banco y colchoneta.',
    level: 'principiante',
    days: [
      {
        name: 'Día 1',
        items: [
          reps('gato-camello', 1, 8, 10, 0, 'movilidad'),
          reps('sentadilla-goblet', 3, 8, 12, 90),
          reps('press-banca-mancuernas', 3, 8, 12, 90),
          reps('remo-mancuerna', 3, 8, 12, 90),
          time('plancha', 3, 30, 45),
        ],
      },
      {
        name: 'Día 2',
        items: [
          reps('bird-dog', 1, 8, 10, 0, 'calentamiento'),
          reps('peso-muerto-rumano', 3, 8, 12, 90),
          reps('press-militar-mancuernas', 3, 8, 12, 90),
          reps('puente-gluteos', 3, 12, 15, 60),
          reps('curl-biceps', 2, 10, 15, 60),
        ],
      },
      {
        name: 'Día 3',
        items: [
          reps('gato-camello', 1, 8, 10, 0, 'movilidad'),
          reps('zancada-alternada', 3, 8, 12, 90),
          reps('flexiones-inclinadas', 3, 8, 12, 75),
          reps('elevaciones-laterales', 3, 12, 15, 60),
          reps('dead-bug', 3, 8, 10, 45),
        ],
      },
    ],
  },
  {
    id: 'gimnasio-torso-pierna',
    name: 'Gimnasio, torso y pierna',
    description: 'Dos días que se alternan. Para quienes ya conocen los ejercicios con barra.',
    level: 'intermedio',
    days: [
      {
        name: 'Torso',
        items: [
          time('bicicleta-fija', 1, 300, 0, 'calentamiento'),
          reps('press-banca', 4, 6, 10, 120),
          reps('jalon-polea', 4, 8, 12, 90),
          reps('press-militar-mancuernas', 3, 8, 12, 90),
          reps('remo-mancuerna', 3, 8, 12, 90),
          reps('extension-triceps-polea', 3, 10, 15, 60),
          reps('curl-biceps', 3, 10, 15, 60),
        ],
      },
      {
        name: 'Pierna',
        items: [
          time('bicicleta-fija', 1, 300, 0, 'calentamiento'),
          reps('sentadilla-barra', 4, 6, 10, 150),
          reps('peso-muerto-rumano', 3, 8, 12, 120),
          reps('prensa-horizontal', 3, 10, 15, 90),
          reps('elevacion-talones', 3, 12, 20, 45),
          time('plancha', 3, 30, 45),
          time('estiramiento-isquiotibiales', 2, 30, 15, 'elongacion'),
        ],
      },
    ],
  },
]
