import type { SeedExercise } from './exercises.ts'

/** Chequeos de consistencia del catálogo. Devuelve la lista de problemas encontrados. */
export function validateSeed(exercises: readonly SeedExercise[]): string[] {
  const problems: string[] = []
  const slugs = new Set<string>()

  for (const e of exercises) {
    if (slugs.has(e.slug)) problems.push(`slug repetido: ${e.slug}`)
    slugs.add(e.slug)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug)) problems.push(`slug inválido: ${e.slug}`)
    if (e.instructions.length === 0) problems.push(`${e.slug}: sin instrucciones`)
    if (e.commonMistakes.length === 0) problems.push(`${e.slug}: sin errores frecuentes`)
  }

  for (const e of exercises) {
    for (const alt of e.alternatives ?? []) {
      if (alt === e.slug) problems.push(`${e.slug}: es alternativa de sí mismo`)
      else if (!slugs.has(alt)) problems.push(`${e.slug}: la alternativa "${alt}" no existe`)
    }
    const tags = (e.contraindications ?? []).map(([z, t]) => `${z}:${t}`)
    if (new Set(tags).size !== tags.length) problems.push(`${e.slug}: contraindicación repetida`)
  }

  return problems
}
