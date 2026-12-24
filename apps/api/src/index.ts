import { createApp } from './app'
import { runDailyMaintenance } from './cron/maintenance'
import type { Bindings } from './env'

const app = createApp()

export default {
  fetch: app.fetch,
  async scheduled(controller, env, ctx) {
    if (controller.cron === '0 6 * * *') {
      ctx.waitUntil(runDailyMaintenance(env))
    }
  },
} satisfies ExportedHandler<Bindings>
