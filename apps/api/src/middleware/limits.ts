import { bodyLimit } from 'hono/body-limit'
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../env'

/** El pedido legítimo más grande, un entrenamiento con 500 series, ronda los 100 KB. */
export const limitBody = bodyLimit({
  maxSize: 512 * 1024,
  onError: () => {
    throw new HTTPException(413, { message: 'El pedido es demasiado grande.' })
  },
})

/** Frena el uso automático de una cuenta. Va después de la autenticación: cuenta por usuario. */
export const limitRate = createMiddleware<AppEnv>(async (c, next) => {
  const result = await c.env.RATE_LIMITER?.limit({ key: c.get('user').id })
  if (result && !result.success) {
    throw new HTTPException(429, { message: 'Demasiados pedidos. Esperá un minuto.' })
  }
  await next()
})
