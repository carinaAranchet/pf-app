import { goalEntrySchema, goalInputSchema, goalStatusSchema } from '@pf/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { parseJson, requireDate, requireOffset, requireUuid } from '../../lib/validate'
import * as service from './service'

export const goalRoutes = new Hono<AppEnv>()
  .get('/goals', async (c) => {
    const offset = requireOffset(c.req.query('utcOffset'))
    return c.json({ goals: await service.listGoals(c.get('db'), c.get('user').id, offset) })
  })

  .post('/goals', async (c) => {
    const input = await parseJson(c, goalInputSchema)
    return c.json({ id: await service.createGoal(c.get('db'), c.get('user').id, input) }, 201)
  })

  .put('/goals/:id', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const input = await parseJson(c, goalInputSchema)
    await service.updateGoal(c.get('db'), c.get('user').id, id, input)
    return c.body(null, 204)
  })

  .put('/goals/:id/status', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const { status } = await parseJson(c, goalStatusSchema)
    await service.setStatus(c.get('db'), c.get('user').id, id, status)
    return c.body(null, 204)
  })

  .delete('/goals/:id', async (c) => {
    await service.deleteGoal(c.get('db'), c.get('user').id, requireUuid(c.req.param('id')))
    return c.body(null, 204)
  })

  .put('/goals/:id/entries/:date', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const date = requireDate(c.req.param('date'))
    const { value } = await parseJson(c, goalEntrySchema)
    await service.saveEntry(c.get('db'), c.get('user').id, id, date, value)
    return c.body(null, 204)
  })

  .delete('/goals/:id/entries/:date', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const date = requireDate(c.req.param('date'))
    await service.deleteEntry(c.get('db'), c.get('user').id, id, date)
    return c.body(null, 204)
  })
