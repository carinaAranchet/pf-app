import type { HealthResponse } from '@pf/shared'
import { Hono, type MiddlewareHandler } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { routePath } from 'hono/route'
import { secureHeaders } from 'hono/secure-headers'
import type { AppEnv } from './env'
import { invalidData, reportError } from './lib/errors'
import { requireAuth, type KeyResolver } from './middleware/auth'
import { withDb } from './middleware/db'
import { limitBody, limitRate } from './middleware/limits'
import { accountRoutes } from './modules/account/routes'
import type { AiProvider } from './modules/assistant/provider'
import { assistantRoutes } from './modules/assistant/routes'
import { catalogRoutes } from './modules/catalog/routes'
import { goalRoutes } from './modules/goals/routes'
import { nutritionRoutes } from './modules/nutrition/routes'
import { profileRoutes } from './modules/profile/routes'
import { progressRoutes } from './modules/progress/routes'
import { reminderRoutes } from './modules/reminders/routes'
import { routineRoutes } from './modules/routines/routes'
import { trainingRoutes } from './modules/training/routes'

export interface AppOptions {
  /** Permite inyectar otra forma de verificar tokens (tests). */
  resolveKey?: KeyResolver
  /** Permite reemplazar la conexión a la base (tests). */
  dbMiddleware?: MiddlewareHandler<AppEnv>
  /** Permite reemplazar el modelo de IA (tests). */
  aiProvider?: AiProvider
}

export function createApp(options: AppOptions = {}) {
  const app = new Hono<AppEnv>()

  app.use('*', secureHeaders())
  app.use('*', async (c, next) => {
    const allowed = c.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    return cors({
      origin: (origin) => (allowed.includes(origin) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type'],
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      maxAge: 86400,
    })(c, next)
  })

  app.get('/health', (c) =>
    c.json<HealthResponse>({ status: 'ok', time: new Date().toISOString() }),
  )

  const v1 = new Hono<AppEnv>()
  v1.use('*', requireAuth(options.resolveKey))
  v1.use('*', limitRate)
  v1.use('*', limitBody)
  v1.use('*', options.dbMiddleware ?? withDb)
  v1.route('/', profileRoutes)
  v1.route('/', accountRoutes)
  v1.route('/', catalogRoutes)
  v1.route('/', routineRoutes)
  v1.route('/', trainingRoutes)
  v1.route('/', progressRoutes)
  v1.route('/', goalRoutes)
  v1.route('/', nutritionRoutes)
  v1.route('/', reminderRoutes)
  v1.route('/', assistantRoutes(options.aiProvider))
  app.route('/v1', v1)

  app.notFound((c) => c.json({ error: 'No encontrado' }, 404))
  app.onError((err, c) => {
    if (err instanceof HTTPException) return c.json({ error: err.message }, err.status)
    const invalid = invalidData(err)
    if (invalid) return c.json({ error: invalid.message }, invalid.status)
    // La ruta con sus parámetros sin reemplazar: no lleva identificadores.
    const where = `${c.req.method} ${routePath(c, -1)}`
    const report = reportError(err, where, c.env.SENTRY_DSN)
    if (c.env.SENTRY_DSN) c.executionCtx.waitUntil(report)
    return c.json({ error: 'Error interno' }, 500)
  })

  return app
}
