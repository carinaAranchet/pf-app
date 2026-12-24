import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../../env'
import { requireUuid } from '../../lib/validate'
import * as service from './service'

export const catalogRoutes = new Hono<AppEnv>()
  .get('/exercises', async (c) =>
    c.json({ exercises: await service.listExercises(c.get('db'), c.get('user').id) }),
  )

  .get('/exercises/:slug', async (c) => {
    const slug = c.req.param('slug')
    if (!/^[a-z0-9-]{1,80}$/.test(slug))
      throw new HTTPException(404, { message: 'No encontramos ese ejercicio.' })
    return c.json(await service.getExercise(c.get('db'), c.get('user').id, slug))
  })

  .put('/exercises/:id/favorite', async (c) => {
    await service.setFavorite(c.get('db'), c.get('user').id, requireUuid(c.req.param('id')), true)
    return c.body(null, 204)
  })

  .delete('/exercises/:id/favorite', async (c) => {
    await service.setFavorite(c.get('db'), c.get('user').id, requireUuid(c.req.param('id')), false)
    return c.body(null, 204)
  })
