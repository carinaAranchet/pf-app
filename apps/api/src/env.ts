import type { Db } from '@pf/db'
import type { AuthUser } from './middleware/auth'

export interface Bindings {
  SUPABASE_URL: string
  ALLOWED_ORIGINS: string
  DATABASE_URL: string
  AI: Ai
  /** Pedidos por minuto de cada usuario. Falta en las pruebas. */
  RATE_LIMITER?: RateLimit
  /** Modelo de Workers AI. Se elige con `pnpm --filter @pf/api eval:assistant`. */
  AI_MODEL: string
  /** Clave para los avisos push (`pnpm --filter @pf/api vapid`). Sin ella, solo quedan en la app. */
  VAPID_PRIVATE_KEY?: string
  /** Proyecto de Sentry que recibe los errores. Sin él, quedan solo en Workers Logs. */
  SENTRY_DSN?: string
}

export interface Variables {
  user: AuthUser
  db: Db
  /** Trabajo que sigue después de responder (streaming): la conexión se cierra al terminar. */
  background?: Promise<unknown>
}

export type AppEnv = { Bindings: Bindings; Variables: Variables }
