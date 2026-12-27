import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../../env'
import * as repo from './repo'

/** La app pide la contraseña justo antes de borrar. Un token robado o viejo no alcanza. */
const RECENT_LOGIN_SECONDS = 10 * 60

/** Derechos sobre los datos personales (RN-010): llevárselos y borrarlos. */
export const accountRoutes = new Hono<AppEnv>()
  .get('/account/export', async (c) => {
    const data = await repo.exportData(c.get('db'), c.get('user').id)
    return c.body(data, 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  })

  .delete('/account', async (c) => {
    if (Date.now() / 1000 - c.get('user').authenticatedAt > RECENT_LOGIN_SECONDS) {
      throw new HTTPException(403, { message: 'Volvé a escribir tu contraseña para borrarla.' })
    }
    await repo.deleteUser(c.get('db'), c.get('user').id)
    return c.body(null, 204)
  })
