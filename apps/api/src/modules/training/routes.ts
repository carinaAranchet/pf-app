import { saveSessionSchema } from '@pf/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { parseJson, requireUuid } from '../../lib/validate'
import * as service from './service'

export const trainingRoutes = new Hono<AppEnv>()
  .get('/sessions', async (c) =>
    c.json({ sessions: await service.listSessions(c.get('db'), c.get('user').id) }),
  )

  .get('/sessions/last-performance', async (c) =>
    c.json({ exercises: await service.listLastPerformance(c.get('db'), c.get('user').id) }),
  )

  .put('/sessions/:id', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const input = await parseJson(c, saveSessionSchema)
    await service.saveSession(c.get('db'), c.get('user').id, id, input)
    return c.body(null, 204)
  })

  .get('/exercises/:id/history', async (c) =>
    c.json({
      history: await service.getExerciseHistory(
        c.get('db'),
        c.get('user').id,
        requireUuid(c.req.param('id')),
        c.req.query('full') === '1',
      ),
    }),
  )
