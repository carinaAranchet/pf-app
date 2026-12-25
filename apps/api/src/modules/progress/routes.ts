import { saveMeasurementSchema } from '@pf/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { parseJson, requireDate } from '../../lib/validate'
import * as service from './service'

export const progressRoutes = new Hono<AppEnv>()
  .get('/progress/exercises', async (c) =>
    c.json({ exercises: await service.listTrainedExercises(c.get('db'), c.get('user').id) }),
  )

  .get('/measurements', async (c) =>
    c.json({ measurements: await service.listMeasurements(c.get('db'), c.get('user').id) }),
  )

  .put('/measurements/:date', async (c) => {
    const date = requireDate(c.req.param('date'))
    const input = await parseJson(c, saveMeasurementSchema)
    await service.saveMeasurement(c.get('db'), c.get('user').id, date, input)
    return c.body(null, 204)
  })

  .delete('/measurements/:date', async (c) => {
    const date = requireDate(c.req.param('date'))
    await service.deleteMeasurement(c.get('db'), c.get('user').id, date)
    return c.body(null, 204)
  })
