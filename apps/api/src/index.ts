import { createApp } from './app'
import { runDailyMaintenance } from './cron/maintenance'
import { runReminders } from './cron/reminders'
import type { Bindings } from './env'

const app = createApp()

export default {
  fetch: app.fetch,
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(controller.cron === '0 6 * * *' ? runDailyMaintenance(env) : runReminders(env))
  },
} satisfies ExportedHandler<Bindings>
