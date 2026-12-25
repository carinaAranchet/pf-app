import { createFromTemplateSchema, createRoutineSchema, updateRoutineSchema } from '@pf/shared'
import { Hono, type Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../../env'
import { parseJson, requireUuid } from '../../lib/validate'
import * as service from './service'

const scope = (c: Context<AppEnv>) => [c.get('db'), c.get('user').id] as const
const routineId = (c: Context<AppEnv>) => requireUuid(c.req.param('id'))

function versionNumber(c: Context<AppEnv>): number {
  const value = c.req.param('number') ?? ''
  if (!/^[1-9]\d{0,8}$/.test(value)) throw new HTTPException(400, { message: 'Versión inválida.' })
  return Number(value)
}

export const routineRoutes = new Hono<AppEnv>()
  .get('/routines', async (c) => c.json({ routines: await service.listRoutines(...scope(c)) }))

  .post('/routines', async (c) => {
    const input = await parseJson(c, createRoutineSchema)
    return c.json(await service.createRoutine(...scope(c), input), 201)
  })

  .post('/routines/from-template', async (c) => {
    const { templateId } = await parseJson(c, createFromTemplateSchema)
    return c.json(await service.createFromTemplate(...scope(c), templateId), 201)
  })

  .get('/routines/:id', async (c) => c.json(await service.getRoutine(...scope(c), routineId(c))))

  .put('/routines/:id', async (c) => {
    const id = routineId(c)
    const input = await parseJson(c, updateRoutineSchema)
    return c.json(await service.updateRoutine(...scope(c), id, input))
  })

  .delete('/routines/:id', async (c) => {
    await service.removeRoutine(...scope(c), routineId(c))
    return c.body(null, 204)
  })

  .post('/routines/:id/duplicate', async (c) =>
    c.json(await service.duplicateRoutine(...scope(c), routineId(c)), 201),
  )

  .post('/routines/:id/activate', async (c) => {
    await service.activateRoutine(...scope(c), routineId(c))
    return c.body(null, 204)
  })

  .get('/routines/:id/versions', async (c) =>
    c.json({ versions: await service.listVersions(...scope(c), routineId(c)) }),
  )

  .get('/routines/:id/versions/:number', async (c) =>
    c.json(await service.getRoutine(...scope(c), routineId(c), versionNumber(c))),
  )

  .post('/routines/:id/versions/:number/restore', async (c) =>
    c.json(await service.restoreVersion(...scope(c), routineId(c), versionNumber(c))),
  )
