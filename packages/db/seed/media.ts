import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Imágenes, GIF y videos de los ejercicios: el nombre del archivo es el slug del ejercicio. */
export const MEDIA_DIR = fileURLToPath(new URL('../../../apps/web/public/media', import.meta.url))
const MEDIA_FILE = /^([a-z0-9-]+)(\.pasos)?\.(webp|gif|png|jpe?g|mp4|webm)$/

const EVERKINETIC =
  'Ilustración: Everkinetic (everkinetic.com), adaptada. Licencia CC BY-SA 4.0: creativecommons.org/licenses/by-sa/4.0'
/** Autor y licencia del material de terceros, por slug. El propio no lo necesita. */
const CREDITS: Record<string, string> = {}

export interface SeedMedia {
  key: string
  credit: string | null
}

/** Material por slug. Un archivo propio tiene prioridad sobre la ilustración ".pasos". */
export function listMedia(files: readonly string[] = readdirSync(MEDIA_DIR)): {
  media: Map<string, SeedMedia>
  problems: string[]
} {
  const media = new Map<string, SeedMedia>()
  const problems: string[] = []
  for (const key of files.filter((f) => !f.endsWith('.md'))) {
    const [, slug, steps] = MEDIA_FILE.exec(key) ?? []
    if (!slug) {
      problems.push(`${key}: nombre o formato inválido`)
      continue
    }
    const previous = media.get(slug)
    if (previous && !previous.key.includes('.pasos.') && !steps) {
      problems.push(`${slug}: tiene más de un archivo`)
    } else if (!previous || !steps) {
      media.set(slug, { key, credit: steps ? EVERKINETIC : (CREDITS[slug] ?? null) })
    }
  }
  return { media, problems }
}
