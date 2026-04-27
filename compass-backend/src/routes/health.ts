import { Hono } from "hono"
import type { CompassBindings } from "../types/env"

export const healthRoutes = new Hono<{ Bindings: CompassBindings }>()

healthRoutes.get("/health", (c) => {
  return c.json({
    status: "ok",
    timestamp: new Date().toISOString(),
  })
})
