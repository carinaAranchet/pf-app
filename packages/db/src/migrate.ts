/**
 * Aplica las migraciones de ./drizzle.
 * Reemplaza a `drizzle-kit migrate`, que oculta el mensaje de error cuando algo falla.
 * Uso: pnpm db:migrate (lee DATABASE_URL del entorno o de packages/db/.env)
 */
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

try {
  process.loadEnvFile('.env')
} catch {
  // sin .env: se usa el entorno
}

const url = process.env.DATABASE_URL
if (!url) {
  console.error('✖ Falta DATABASE_URL (Session pooler de Supabase, puerto 5432).')
  process.exit(1)
}

let host = '(no se pudo leer)'
let port = ''
try {
  const parsed = new URL(url)
  host = parsed.hostname
  port = parsed.port
} catch {
  console.error(
    '✖ DATABASE_URL no es una URL válida. ¿Tiene comillas, espacios o símbolos sin codificar en la contraseña?',
  )
  process.exit(1)
}
console.log(`Conectando a ${host}:${port || '5432'} ...`)
if (port === '6543') {
  console.warn(
    '⚠ Estás usando el Transaction pooler (6543). Para migrar usá el Session pooler (5432).',
  )
}

const client = postgres(url, { max: 1, onnotice: () => {} })
try {
  await migrate(drizzle(client), { migrationsFolder: './drizzle' })
  console.log('✔ Migraciones aplicadas')
} catch (error) {
  const e = error as {
    message?: string
    code?: string
    cause?: { message?: string; code?: string }
  }
  console.error('✖ Error al migrar:')
  console.error(`  ${e.message ?? String(error)}${e.code ? ` (código ${e.code})` : ''}`)
  if (e.cause?.message)
    console.error(`  Causa: ${e.cause.message}${e.cause.code ? ` (${e.cause.code})` : ''}`)
  process.exitCode = 1
} finally {
  await client.end({ timeout: 5 })
}
