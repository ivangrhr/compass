import { Hono } from "hono"
import { logger } from "hono/logger"
import { runScheduledReminders } from "./lib/reminderRunner"
import { compassCors } from "./middleware/cors"
import { adminReminderRoutes } from "./routes/adminReminders"
import { healthRoutes } from "./routes/health"
import { testAuthContextRoutes } from "./routes/testAuthContext"
import type { CompassBindings } from "./types/env"

const app = new Hono<{ Bindings: CompassBindings }>()

app.use("*", logger())
app.use("*", compassCors())

app.route("/", healthRoutes)
app.route("/", adminReminderRoutes)
app.route("/test", testAuthContextRoutes)

export default {
  fetch: app.fetch,
  async scheduled(
    event: ScheduledEvent,
    env: CompassBindings,
    ctx: ExecutionContext,
  ): Promise<void> {
    const now = new Date(event.scheduledTime)
    ctx.waitUntil(runScheduledReminders(env, now))
  },
}
