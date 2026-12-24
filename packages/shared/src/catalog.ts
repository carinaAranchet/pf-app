import { z } from 'zod'
import { bodyZoneSchema, restrictionTypeSchema } from './restrictions'

export const MUSCLE_GROUPS = [
  'pecho',
  'espalda',
  'hombros',
  'biceps',
  'triceps',
  'core',
  'gluteos',
  'cuadriceps',
  'isquiotibiales',
  'pantorrillas',
  'cuerpo_completo',
] as const

/** Equipamiento. Un ejercicio sin equipamiento tiene la lista vacía. */
export const EQUIPMENT = [
  'mancuernas',
  'barra',
  'kettlebell',
  'banda',
  'maquina',
  'polea',
  'barra_dominadas',
  'banco',
  'colchoneta',
  'bicicleta_fija',
  'soga',
] as const

export const DIFFICULTIES = ['principiante', 'intermedio', 'avanzado'] as const
export const MODALITIES = ['fuerza', 'cardio', 'movilidad', 'estabilidad'] as const

export const muscleGroupSchema = z.enum(MUSCLE_GROUPS)
export const equipmentSchema = z.enum(EQUIPMENT)
export const difficultySchema = z.enum(DIFFICULTIES)
export const modalitySchema = z.enum(MODALITIES)

export type MuscleGroup = z.infer<typeof muscleGroupSchema>
export type Equipment = z.infer<typeof equipmentSchema>
export type Difficulty = z.infer<typeof difficultySchema>
export type Modality = z.infer<typeof modalitySchema>

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  hombros: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  core: 'Core',
  gluteos: 'Glúteos',
  cuadriceps: 'Cuádriceps',
  isquiotibiales: 'Isquiotibiales',
  pantorrillas: 'Pantorrillas',
  cuerpo_completo: 'Cuerpo completo',
}

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  mancuernas: 'Mancuernas',
  barra: 'Barra y discos',
  kettlebell: 'Kettlebell',
  banda: 'Bandas elásticas',
  maquina: 'Máquinas de gimnasio',
  polea: 'Polea',
  barra_dominadas: 'Barra de dominadas',
  banco: 'Banco',
  colchoneta: 'Colchoneta',
  bicicleta_fija: 'Bicicleta fija',
  soga: 'Soga',
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
}

export const MODALITY_LABELS: Record<Modality, string> = {
  fuerza: 'Fuerza',
  cardio: 'Cardio',
  movilidad: 'Movilidad',
  estabilidad: 'Estabilidad',
}

export const contraindicationSchema = z.object({
  bodyZone: bodyZoneSchema,
  type: restrictionTypeSchema,
})

/** Conflicto entre una contraindicación del ejercicio y una restricción del usuario (RF-017). */
export const exerciseConflictSchema = contraindicationSchema.extend({
  severity: z.enum(['leve', 'moderada', 'estricta']),
})
export type ExerciseConflict = z.infer<typeof exerciseConflictSchema>

export const exerciseSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  primaryMuscle: muscleGroupSchema,
  secondaryMuscles: z.array(muscleGroupSchema),
  equipment: z.array(equipmentSchema),
  difficulty: difficultySchema,
  modality: modalitySchema,
  mediaKey: z.string().nullable(),
  isFavorite: z.boolean(),
  conflicts: z.array(exerciseConflictSchema),
})
export type ExerciseSummary = z.infer<typeof exerciseSummarySchema>

export const exerciseDetailSchema = exerciseSummarySchema.extend({
  description: z.string(),
  instructions: z.array(z.string()),
  commonMistakes: z.array(z.string()),
  precautions: z.array(z.string()),
  mediaCredit: z.string().nullable(),
  contraindications: z.array(contraindicationSchema),
  alternatives: z.array(exerciseSummarySchema),
})
export type ExerciseDetail = z.infer<typeof exerciseDetailSchema>

const SEVERITY_ORDER = { leve: 0, moderada: 1, estricta: 2 } as const

/**
 * Cruza las restricciones del usuario con las contraindicaciones de un ejercicio (RF-017, RN-001).
 * Devuelve un conflicto por contraindicación afectada, con la severidad más alta registrada.
 */
export function computeConflicts(
  restrictions: readonly {
    bodyZone: ExerciseConflict['bodyZone']
    type: ExerciseConflict['type']
    severity: ExerciseConflict['severity']
  }[],
  contraindications: readonly {
    bodyZone: ExerciseConflict['bodyZone']
    type: ExerciseConflict['type']
  }[],
): ExerciseConflict[] {
  const conflicts: ExerciseConflict[] = []
  for (const c of contraindications) {
    const matching = restrictions.filter((r) => r.bodyZone === c.bodyZone && r.type === c.type)
    if (matching.length === 0) continue
    const severity = matching.reduce(
      (max, r) => (SEVERITY_ORDER[r.severity] > SEVERITY_ORDER[max] ? r.severity : max),
      matching[0]!.severity,
    )
    conflicts.push({ bodyZone: c.bodyZone, type: c.type, severity })
  }
  return conflicts
}

/** ¿El usuario tiene todo el equipamiento que pide el ejercicio? */
export function hasRequiredEquipment(
  required: readonly Equipment[],
  available: readonly Equipment[],
): boolean {
  return required.every((e) => available.includes(e))
}

/** Normaliza texto para búsquedas: minúsculas y sin tildes. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}
