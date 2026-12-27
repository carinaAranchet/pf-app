import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Imágenes, GIF y videos de los ejercicios: el nombre del archivo es el slug del ejercicio. */
export const MEDIA_DIR = fileURLToPath(new URL('../../../apps/web/public/media', import.meta.url))
/** `.pasos` y `.anim` son el material de base; un archivo sin marca lo reemplaza. */
const MEDIA_FILE = /^([a-z0-9-]+)(\.pasos|\.anim)?\.(webp|gif|png|jpe?g|mp4|webm)$/
/** Cuadro fijo de cada `.anim.webp`: la app lo deduce del nombre. */
const STILL = '.quieta.webp'

const EVERKINETIC =
  'Ilustración: Everkinetic (everkinetic.com), adaptada. Licencia CC BY-SA 4.0: creativecommons.org/licenses/by-sa/4.0'
const GOULART =
  'Video: Goulart (wger.de), recortado. Licencia CC BY-SA 4.0: creativecommons.org/licenses/by-sa/4.0'
/** Autor y licencia del material de terceros, por archivo. El propio no lo necesita. */
const CREDITS: Record<string, string> = Object.fromEntries(
  [
    'sentadilla-bulgara',
    'peso-muerto',
    'peso-muerto-rumano',
    'hip-thrust',
    'jalon-polea',
    'prensa-horizontal',
  ].map((slug) => [`${slug}.anim.webp`, GOULART]),
)

const isBase = (key: string) => /\.(pasos|anim)\./.test(key)

export interface SeedMedia {
  key: string
  credit: string | null
}

/** Material por slug. Un archivo sin marca tiene prioridad sobre el de base. */
export function listMedia(files: readonly string[] = readdirSync(MEDIA_DIR)): {
  media: Map<string, SeedMedia>
  problems: string[]
} {
  const media = new Map<string, SeedMedia>()
  const problems: string[] = []
  for (const key of files.filter((f) => !f.endsWith('.md') && !f.endsWith(STILL))) {
    const [, slug, base] = MEDIA_FILE.exec(key) ?? []
    if (!slug) {
      problems.push(`${key}: nombre o formato inválido`)
      continue
    }
    const previous = media.get(slug)
    if (previous && isBase(previous.key) === !!base) {
      problems.push(`${slug}: tiene más de un archivo`)
    } else if (!previous || !base) {
      media.set(slug, { key, credit: base === '.pasos' ? EVERKINETIC : (CREDITS[key] ?? null) })
    }
  }
  return { media, problems }
}
