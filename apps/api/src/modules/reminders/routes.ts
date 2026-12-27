import { pushSubscriptionSchema, reminderInputSchema, reminderSettingsSchema } from '@pf/shared'
import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { parseJson, requireUuid } from '../../lib/validate'
import * as service from './service'

export const reminderRoutes = new Hono<AppEnv>()
  .get('/reminders', async (c) =>
    c.json(await service.getReminders(c.get('db'), c.get('user').id, c.env.VAPID_PRIVATE_KEY)),
  )

  .post('/reminders', async (c) => {
    const input = await parseJson(c, reminderInputSchema)
    return c.json({ id: await service.createReminder(c.get('db'), c.get('user').id, input) }, 201)
  })

  // Antes de /:id, para que "settings" no se tome como un identificador.
  .put('/reminders/settings', async (c) => {
    const settings = await parseJson(c, reminderSettingsSchema)
    await service.saveSettings(c.get('db'), c.get('user').id, settings)
    return c.body(null, 204)
  })

  .put('/reminders/:id', async (c) => {
    const id = requireUuid(c.req.param('id'))
    const input = await parseJson(c, reminderInputSchema)
    await service.updateReminder(c.get('db'), c.get('user').id, id, input)
    return c.body(null, 204)
  })

  .delete('/reminders/:id', async (c) => {
    await service.deleteReminder(c.get('db'), c.get('user').id, requireUuid(c.req.param('id')))
    return c.body(null, 204)
  })

  .get('/notifications', async (c) =>
    c.json({ notifications: await service.listNotifications(c.get('db'), c.get('user').id) }),
  )

  .post('/notifications/read', async (c) => {
    await service.markRead(c.get('db'), c.get('user').id)
    return c.body(null, 204)
  })

  .put('/push/subscription', async (c) => {
    const input = await parseJson(c, pushSubscriptionSchema)
    await service.subscribe(c.get('db'), c.get('user').id, input)
    return c.body(null, 204)
  })

  .post('/push/test', async (c) => {
    const { endpoint } = await parseJson(c, pushSubscriptionSchema.pick({ endpoint: true }))
    const vapid = service.vapidFrom(c.env)
    return c.json({
      result: await service.sendTest(c.get('db'), c.get('user').id, endpoint, vapid),
    })
  })

  .delete('/push/subscription', async (c) => {
    const { endpoint } = await parseJson(c, pushSubscriptionSchema.pick({ endpoint: true }))
    await service.unsubscribe(c.get('db'), c.get('user').id, endpoint)
    return c.body(null, 204)
  })
