import { defineConfig } from 'drizzle-kit'

// En local lee packages/db/.env. En CI DATABASE_URL viene como variable de entorno.
try {
  process.loadEnvFile('.env')
} catch {
  // sin .env: se usa el entorno
}

// Para migrar usar la conexión "Session pooler" (puerto 5432) de Supabase,
// no la de "Transaction pooler" (6543) que usa la API.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './drizzle',
  schemaFilter: ['public'],
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
})
