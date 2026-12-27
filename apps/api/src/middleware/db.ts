import { createDb } from '@pf/db'
import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../env'

/** Abre una conexión por request y la cierra al terminar sin demorar la respuesta. */
export const withDb = createMiddleware<AppEnv>(async (c, next) => {
  const { db, close } = createDb(c.env.DATABASE_URL)
  c.set('db', db)
  try {
    await next()
  } finally {
    const background = Promise.resolve(c.get('background')).catch(() => {})
    c.executionCtx.waitUntil(background.then(close))
  }
})
