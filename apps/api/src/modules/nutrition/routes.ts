import { mealInputSchema, waterInputSchema } from '@pf/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { parseJson, requireDate, requireUuid } from '../../lib/validate'
import * as service from './service'

export const nutritionRoutes = new Hono<AppEnv>()
  .get('/nutrition', async (c) =>
    c.json({ days: await service.listDays(c.get('db'), c.get('user').id) }),
  )

  .get('/nutrition/:date', async (c) => {
    const date = requireDate(c.req.param('date'))
    return c.json(await service.getDay(c.get('db'), c.get('user').id, date))
  })

  .put('/meals/:id', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const input = await parseJson(c, mealInputSchema)
    await service.saveMeal(c.get('db'), c.get('user').id, id, input)
    return c.body(null, 204)
  })

  .delete('/meals/:id', async (c) => {
    await service.deleteMeal(c.get('db'), c.get('user').id, requireUuid(c.req.param('id')))
    return c.body(null, 204)
  })

  .put('/water/:date', async (c) => {
    const date = requireDate(c.req.param('date'))
    const { ml } = await parseJson(c, waterInputSchema)
    await service.saveWater(c.get('db'), c.get('user').id, date, ml)
    return c.body(null, 204)
  })
