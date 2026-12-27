import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import * as repo from './repo'

/** Derechos sobre los datos personales (RN-010): llevárselos y borrarlos. */
export const accountRoutes = new Hono<AppEnv>()
  .get('/account/export', async (c) => {
    const data = await repo.exportData(c.get('db'), c.get('user').id)
    return c.body(data, 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  })

  .delete('/account', async (c) => {
    await repo.deleteUser(c.get('db'), c.get('user').id)
    return c.body(null, 204)
  })
