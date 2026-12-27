import { createApp } from './app'
import { runDailyMaintenance } from './cron/maintenance'
import { runReminders } from './cron/reminders'
import type { Bindings } from './env'
import { reportError } from './lib/errors'

const app = createApp()

export default {
  fetch: app.fetch,
  async scheduled(controller, env, ctx) {
    const task = controller.cron === '0 6 * * *' ? runDailyMaintenance : runReminders
    ctx.waitUntil(task(env).catch((e) => reportError(e, `cron ${controller.cron}`, env.SENTRY_DSN)))
  },
} satisfies ExportedHandler<Bindings>
