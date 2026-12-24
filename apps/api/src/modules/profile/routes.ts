import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { getMe } from './service'

export const profileRoutes = new Hono<AppEnv>().get('/me', async (c) => {
  return c.json(await getMe(c.get('db'), c.get('user')))
})
