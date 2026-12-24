import { z } from 'zod'

/**
 * Taxonomía de restricciones físicas (Fase 0 del plan).
 * Los ejercicios del catálogo se etiquetan con las mismas claves, lo que permite
 * cruzar restricciones y contraindicaciones de forma determinística (RF-017, RF-051, RN-001).
 * Borrador inicial: se valida y amplía antes de cargar el catálogo.
 */
export const BODY_ZONES = [
  'cervical',
  'dorsal',
  'lumbar',
  'hombro',
  'codo',
  'muneca',
  'cadera',
  'rodilla',
  'tobillo',
  'pie',
] as const

export const RESTRICTION_TYPES = [
  'evitar_carga_axial',
  'evitar_impacto',
  'evitar_flexion',
  'evitar_extension',
  'evitar_rotacion',
  'evitar_por_encima_cabeza',
  'rango_limitado',
  'evitar_carga',
] as const

export const RESTRICTION_SEVERITIES = ['leve', 'moderada', 'estricta'] as const
export const RESTRICTION_SOURCES = ['profesional', 'autodeclarada'] as const

export const bodyZoneSchema = z.enum(BODY_ZONES)
export const restrictionTypeSchema = z.enum(RESTRICTION_TYPES)
export const restrictionSeveritySchema = z.enum(RESTRICTION_SEVERITIES)
export const restrictionSourceSchema = z.enum(RESTRICTION_SOURCES)

export type BodyZone = z.infer<typeof bodyZoneSchema>
export type RestrictionType = z.infer<typeof restrictionTypeSchema>

export const BODY_ZONE_LABELS: Record<BodyZone, string> = {
  cervical: 'Cervical',
  dorsal: 'Dorsal',
  lumbar: 'Lumbar',
  hombro: 'Hombro',
  codo: 'Codo',
  muneca: 'Muñeca',
  cadera: 'Cadera',
  rodilla: 'Rodilla',
  tobillo: 'Tobillo',
  pie: 'Pie',
}

export const RESTRICTION_TYPE_LABELS: Record<RestrictionType, string> = {
  evitar_carga_axial: 'Evitar carga sobre la columna',
  evitar_impacto: 'Evitar impacto',
  evitar_flexion: 'Evitar flexión',
  evitar_extension: 'Evitar extensión',
  evitar_rotacion: 'Evitar rotación',
  evitar_por_encima_cabeza: 'Evitar brazos por encima de la cabeza',
  rango_limitado: 'Rango de movimiento limitado',
  evitar_carga: 'Evitar carga en la zona',
}

export type RestrictionSeverity = z.infer<typeof restrictionSeveritySchema>
export type RestrictionSource = z.infer<typeof restrictionSourceSchema>

export const RESTRICTION_SEVERITY_LABELS: Record<
  RestrictionSeverity,
  { label: string; hint: string }
> = {
  leve: { label: 'Leve', hint: 'Molestia ocasional' },
  moderada: { label: 'Moderada', hint: 'Tengo que cuidarla' },
  estricta: { label: 'Estricta', hint: 'Indicación de no hacerlo' },
}

export const RESTRICTION_SOURCE_LABELS: Record<RestrictionSource, string> = {
  profesional: 'Me lo indicó un profesional',
  autodeclarada: 'Lo sé por experiencia propia',
}

export interface RestrictionTag {
  bodyZone: BodyZone
  type: RestrictionType
}

/** Devuelve las contraindicaciones de un ejercicio que chocan con las restricciones del usuario. */
export function findConflicts(
  userRestrictions: readonly RestrictionTag[],
  exerciseContraindications: readonly RestrictionTag[],
): RestrictionTag[] {
  return exerciseContraindications.filter((c) =>
    userRestrictions.some((r) => r.bodyZone === c.bodyZone && r.type === c.type),
  )
}
