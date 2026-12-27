import {
  acceptTermsSchema,
  createRestrictionSchema,
  updateEquipmentSchema,
  updateProfileSchema,
  updateRestrictionSchema,
} from '@pf/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { parseJson, requireUuid } from '../../lib/validate'
import * as service from './service'

export const profileRoutes = new Hono<AppEnv>()
  .get('/me', async (c) => c.json(await service.getMe(c.get('db'), c.get('user'))))

  .patch('/profile', async (c) => {
    const input = await parseJson(c, updateProfileSchema)
    return c.json(await service.updateProfile(c.get('db'), c.get('user').id, input))
  })

  .put('/profile/equipment', async (c) => {
    const { equipment } = await parseJson(c, updateEquipmentSchema)
    return c.json({
      equipment: await service.setEquipment(c.get('db'), c.get('user').id, equipment),
    })
  })

  .post('/profile/terms', async (c) => {
    const { version } = await parseJson(c, acceptTermsSchema)
    return c.json(await service.acceptTerms(c.get('db'), c.get('user').id, version))
  })

  .post('/profile/onboarding-complete', async (c) =>
    c.json(await service.completeOnboarding(c.get('db'), c.get('user').id)),
  )

  .post('/profile/health-consent', async (c) =>
    c.json(await service.giveHealthConsent(c.get('db'), c.get('user').id)),
  )

  .delete('/profile/health-consent', async (c) =>
    c.json(await service.revokeHealthConsent(c.get('db'), c.get('user').id)),
  )

  .post('/restrictions', async (c) => {
    const input = await parseJson(c, createRestrictionSchema)
    return c.json(await service.addRestriction(c.get('db'), c.get('user').id, input), 201)
  })

  .patch('/restrictions/:id', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const input = await parseJson(c, updateRestrictionSchema)
    return c.json(await service.editRestriction(c.get('db'), c.get('user').id, id, input))
  })

  .delete('/restrictions/:id', async (c) => {
    const id = requireUuid(c.req.param('id'))
    await service.removeRestriction(c.get('db'), c.get('user').id, id)
    return c.body(null, 204)
  })
