import { chatRequestSchema } from '@pf/shared'
import { Hono, type Context } from 'hono'
import { streamSSE } from 'hono/streaming'
import type { AppEnv } from '../../env'
import { parseJson, requireUuid } from '../../lib/validate'
import { workersAi, type AiProvider } from './provider'
import * as service from './service'

const scope = (c: Context<AppEnv>) => [c.get('db'), c.get('user').id] as const

/** `provider` permite reemplazar el modelo en las pruebas. */
export const assistantRoutes = (provider?: AiProvider) =>
  new Hono<AppEnv>()
    .post('/assistant/chat', async (c) => {
      const input = await parseJson(c, chatRequestSchema)
      const ai = provider ?? workersAi(c.env.AI, c.env.AI_MODEL)
      const events = await service.startChat(...scope(c), ai, input)
      return streamSSE(c, async (stream) => {
        const work = (async () => {
          // Si el usuario cierra la app, la respuesta se termina igual y queda guardada.
          for await (const event of events) await stream.writeSSE({ data: JSON.stringify(event) })
        })()
        c.set('background', work)
        await work
      })
    })

    .get('/assistant/conversations', async (c) =>
      c.json({ conversations: await service.listConversations(...scope(c)) }),
    )

    .delete('/assistant/conversations', async (c) => {
      await service.deleteAllConversations(...scope(c))
      return c.body(null, 204)
    })

    .get('/assistant/conversations/:id', async (c) =>
      c.json(await service.getConversation(...scope(c), requireUuid(c.req.param('id')))),
    )

    .delete('/assistant/conversations/:id', async (c) => {
      await service.deleteConversation(...scope(c), requireUuid(c.req.param('id')))
      return c.body(null, 204)
    })

    .post('/assistant/actions/:id/confirm', async (c) =>
      c.json(await service.confirmAction(...scope(c), requireUuid(c.req.param('id')))),
    )

    .post('/assistant/actions/:id/discard', async (c) =>
      c.json(await service.discardAction(...scope(c), requireUuid(c.req.param('id')))),
    )
