import { Hono } from 'hono'

export function createHealthRoutes() {
  const app = new Hono()

  app.get('/', (c) => {
    return c.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
    })
  })

  return app
}
