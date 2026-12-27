/**
 * Carga o actualiza el catálogo de ejercicios (idempotente: se puede correr en cada despliegue).
 * Uso: pnpm db:seed (lee DATABASE_URL del entorno o de packages/db/.env)
 */
import postgres from 'postgres'
import { SEED_EXERCISES } from './exercises.ts'
import { listMedia } from './media.ts'
import { validateSeed } from './validate.ts'

try {
  process.loadEnvFile('.env')
} catch {
  // sin .env: se usa el entorno
}

const { media, problems: mediaProblems } = listMedia()
const problems = [...validateSeed(SEED_EXERCISES), ...mediaProblems]
if (problems.length > 0) {
  console.error('✖ El catálogo tiene errores:')
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}

const url = process.env.DATABASE_URL
if (!url) {
  console.error('✖ Falta DATABASE_URL.')
  process.exit(1)
}

/** Literal de array de Postgres ({"a","b"}), con comillas y barras escapadas. */
const pgArray = (values: readonly string[] = []) =>
  `{${values.map((v) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`).join(',')}}`

const sql = postgres(url, { max: 1, onnotice: () => {} })
try {
  await sql.begin(async (tx) => {
    const ids = new Map<string, string>()

    for (const e of SEED_EXERCISES) {
      const [row] = await tx<{ id: string }[]>`
        insert into public.exercises (
          slug, name, description, primary_muscle, secondary_muscles, equipment,
          difficulty, modality, instructions, common_mistakes, precautions,
          media_key, media_credit
        ) values (
          ${e.slug}, ${e.name}, ${e.description}, ${e.primaryMuscle},
          ${pgArray(e.secondaryMuscles)}::muscle_group[],
          ${pgArray(e.equipment)}::equipment[],
          ${e.difficulty}, ${e.modality},
          ${pgArray(e.instructions)}::text[],
          ${pgArray(e.commonMistakes)}::text[],
          ${pgArray(e.precautions)}::text[],
          ${media.get(e.slug)?.key ?? null}, ${media.get(e.slug)?.credit ?? null}
        )
        on conflict (slug) do update set
          name = excluded.name,
          description = excluded.description,
          primary_muscle = excluded.primary_muscle,
          secondary_muscles = excluded.secondary_muscles,
          equipment = excluded.equipment,
          difficulty = excluded.difficulty,
          modality = excluded.modality,
          instructions = excluded.instructions,
          common_mistakes = excluded.common_mistakes,
          precautions = excluded.precautions,
          media_key = excluded.media_key,
          media_credit = excluded.media_credit,
          is_published = true
        returning id
      `
      ids.set(e.slug, row!.id)
    }

    const allIds = [...ids.values()]
    await tx`delete from public.exercise_contraindications where exercise_id = any(${pgArray(allIds)}::uuid[])`
    await tx`delete from public.exercise_alternatives where exercise_id = any(${pgArray(allIds)}::uuid[])`

    for (const e of SEED_EXERCISES) {
      const id = ids.get(e.slug)!
      for (const [zone, type] of e.contraindications ?? []) {
        await tx`
          insert into public.exercise_contraindications (exercise_id, body_zone, type)
          values (${id}, ${zone}, ${type})
        `
      }
      for (const [position, altSlug] of (e.alternatives ?? []).entries()) {
        await tx`
          insert into public.exercise_alternatives (exercise_id, alternative_id, position)
          values (${id}, ${ids.get(altSlug)!}, ${position})
        `
      }
    }
  })
  console.log(`✔ Catálogo actualizado: ${SEED_EXERCISES.length} ejercicios`)
} catch (error) {
  console.error('✖ Error al cargar el catálogo:', (error as Error).message)
  process.exitCode = 1
} finally {
  await sql.end({ timeout: 5 })
}
