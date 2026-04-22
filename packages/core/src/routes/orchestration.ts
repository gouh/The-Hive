import { Hono } from 'hono'
import { AgentRegistry } from '../services/agent-registry'
import { TaskQueue } from '../services/task-queue'
import { Orchestrator } from '../services/orchestrator'

export function createAgentRoutes() {
  const app = new Hono()
  const registry = AgentRegistry.getInstance()

  app.get('/', (c) => c.json(registry.getAllAgents()))

  app.post('/', async (c) => {
    const body = await c.req.json()
    const agent = registry.createAgent(body)
    return c.json(agent, 201)
  })

  app.get('/:id', (c) => {
    const agent = registry.getAgent(c.req.param('id'))
    return agent ? c.json(agent) : c.json({ error: 'Not found' }, 404)
  })

  app.patch('/:id', async (c) => {
    const agent = registry.updateAgent(c.req.param('id'), await c.req.json())
    return agent ? c.json(agent) : c.json({ error: 'Not found' }, 404)
  })

  app.delete('/:id', (c) => {
    registry.deleteAgent(c.req.param('id'))
    return c.json({ success: true })
  })

  app.get('/:id/subagents', (c) => c.json(registry.getSubAgents(c.req.param('id'))))

  // Tasks assigned to this agent
  app.get('/:id/tasks', (c) => {
    const queue = TaskQueue.getInstance()
    return c.json(queue.getByAgent(c.req.param('id')))
  })

  // Memory
  app.get('/:id/memory', (c) => {
    const type = c.req.query('type')
    const limit = parseInt(c.req.query('limit') || '50')
    return c.json(registry.getMemory(c.req.param('id'), { type, limit }))
  })

  app.post('/:id/memory', async (c) => {
    const { type, content, sourceSession } = await c.req.json()
    const entry = registry.addMemory(c.req.param('id'), type, content, sourceSession)
    return c.json(entry, 201)
  })

  return app
}

export function createTaskRoutes() {
  const app = new Hono()
  const queue = TaskQueue.getInstance()

  app.get('/', (c) => {
    const status = c.req.query('status')
    const agentId = c.req.query('agentId')
    if (agentId) return c.json(queue.getByAgent(agentId, status || undefined))
    return c.json(queue.getReady(50))
  })

  // All tasks (for dashboard)
  app.get('/all', (c) => {
    return c.json(queue.getAllTasks(100))
  })

  app.post('/', async (c) => {
    const body = await c.req.json()
    const task = queue.enqueue(body)
    return c.json(task, 201)
  })

  app.get('/:id', (c) => {
    const task = queue.getTask(c.req.param('id'))
    return task ? c.json(task) : c.json({ error: 'Not found' }, 404)
  })

  app.post('/:id/complete', async (c) => {
    const { output } = await c.req.json()
    const task = queue.complete(c.req.param('id'), output)
    return task ? c.json(task) : c.json({ error: 'Not found' }, 404)
  })

  app.post('/:id/fail', async (c) => {
    const { error } = await c.req.json()
    const task = queue.fail(c.req.param('id'), error)
    return task ? c.json(task) : c.json({ error: 'Not found' }, 404)
  })

  app.post('/:id/cancel', (c) => {
    queue.cancel(c.req.param('id'))
    return c.json({ success: true })
  })

  app.get('/:id/subtasks', (c) => c.json(queue.getSubtasks(c.req.param('id'))))

  return app
}

export function createOrchestrateRoutes() {
  const app = new Hono()
  const orchestrator = Orchestrator.getInstance()
  const queue = TaskQueue.getInstance()

  app.post('/', async (c) => {
    const body = await c.req.json()
    const result = await orchestrator.submit(body)
    return c.json(result, 201)
  })

  app.get('/:orchestrationId', (c) => {
    const tasks = queue.getByOrchestration(c.req.param('orchestrationId'))
    const complete = queue.isOrchestrationComplete(c.req.param('orchestrationId'))
    return c.json({ orchestrationId: c.req.param('orchestrationId'), complete, tasks })
  })

  return app
}
