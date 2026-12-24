import type { Db } from '@pf/db'
import type { AuthUser } from './middleware/auth'

export interface Bindings {
  SUPABASE_URL: string
  ALLOWED_ORIGINS: string
  DATABASE_URL: string
}

export interface Variables {
  user: AuthUser
  db: Db
}

export type AppEnv = { Bindings: Bindings; Variables: Variables }
