import { Hono } from 'hono'
import { cors } from 'hono/cors'
import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'
import { mkdirSync, existsSync } from 'fs'

import { createHealthRoutes } from './routes/health'
import { createSSERoutes } from './routes/sse'
import { createFileRoutes } from './routes/files'
import { logger } from './utils/logger'
import { initializeDatabase } from './db/schema'
import { bootstrapKiroConfigs } from './utils/bootstrap'
import { SessionManager } from './services/session-manager'
import { WSManager } from './services/ws-manager'
import { AgentService } from './services/agent-service'
import { AgentRegistry } from './services/agent-registry'
import { TaskQueue } from './services/task-queue'
import { Orchestrator } from './services/orchestrator'
import { DelegationMCP } from './services/delegation-mcp'
import { kiroManager } from './services/kiro-manager'
import { createAgentRoutes, createTaskRoutes, createOrchestrateRoutes } from './routes/orchestration'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const CORE_PORT = parseInt(process.env.CORE_PORT || process.env.PORT || '5003', 10)
const HOST = process.env.HOST || '0.0.0.0'
const DATABASE_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), '.starfield', 'core.db')
const REPOS_PATH = process.env.REPOS_PATH || path.join(process.cwd(), '.starfield', 'repos')

const dbDir = path.dirname(DATABASE_PATH)
if (!existsSync(dbDir)) {
  mkdirSync(dbDir, { recursive: true })
}

logger.info(`Starting Starfield Core...`)
logger.info(`  PORT: ${CORE_PORT}`)
logger.info(`  DATABASE_PATH: ${DATABASE_PATH}`)
logger.info(`  REPOS_PATH: ${REPOS_PATH}`)

// Bootstrap: sync project configs (skills, templates) to ~/.kiro/
bootstrapKiroConfigs()

const db = initializeDatabase(DATABASE_PATH)
SessionManager.initialize(db)
AgentRegistry.initialize(db)
AgentRegistry.getInstance().syncAllToKiro()
TaskQueue.initialize(db)
const wsManager = WSManager.getInstance()
const agentService = AgentService.getInstance()
const orchestrator = Orchestrator.getInstance()
orchestrator.start()
const delegationMCP = DelegationMCP.getInstance()
delegationMCP.start()

const app = new Hono()

app.use('/*', cors({
  origin: (origin) => {
    const trustedOrigins = (process.env.TRUSTED_ORIGINS || 'http://localhost:3000,http://localhost:5173').split(',').map(o => o.trim())
    if (!origin) return trustedOrigins[0]
    if (trustedOrigins.includes(origin)) return origin
    return trustedOrigins[0]
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}))

app.use('/global/*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))

app.route('/global/health', createHealthRoutes())
app.route('/global/event', createSSERoutes())
app.route('/api/files', createFileRoutes())
app.route('/global/agents', createAgentRoutes())
app.route('/global/tasks', createTaskRoutes())
app.route('/global/orchestrate', createOrchestrateRoutes())

app.post('/global/session', async (c) => {
  try {
    const body = await c.req.json()
    
    logger.info('[Creating session]', { body })
    
    const { session, publicId } = await agentService.createSession({
      agentId: body.agentId || 'unknown',
      directory: body.directory || process.cwd(),
      title: body.title || 'Agent Session',
      skills: body.skills || [],
      personality: body.personality || 'Custom',
      initialPrompt: body.initialPrompt || '',
      provider: body.provider || 'kiro'
    })
    
    logger.info('[Session created]', { publicId, providerId: session.id })
    
    return c.json({
      id: publicId,
      providerId: session.id,
      provider: session.provider,
      directory: session.directory,
      title: session.title,
      agentId: body.agentId,
      time: { created: session.createdAt, updated: session.updatedAt }
    })
  } catch (error) {
    logger.error('[Session creation failed]', error)
    return c.json({ error: 'Failed to create session' }, 500)
  }
})

app.post('/global/session/:id/message', async (c) => {
  try {
    const sessionId = c.req.param('id')
    const body = await c.req.json()
    
    logger.info('[Sending message]', { sessionId, message: body.message })
    
    await agentService.sendMessage(sessionId, body.message || body.prompt || '')
    
    return c.json({ success: true })
  } catch (error) {
    logger.error('[Send message failed]', error)
    return c.json({ error: error instanceof Error ? error.message : 'Failed to send message' }, 500)
  }
})

app.post('/global/session/:id/abort', async (c) => {
  try {
    const sessionId = c.req.param('id')
    
    logger.info('[Aborting session]', { sessionId })
    await agentService.abortSession(sessionId)
    return c.json({ success: true })
  } catch (error) {
    logger.error('[Abort failed]', error)
    return c.json({ error: 'Failed to abort session' }, 500)
  }
})

app.get('/event', async (c) => {
  const sessionId = c.req.query('sessionId')
  if (!sessionId) {
    return c.json({ error: 'sessionId parameter required' }, 400)
  }
  
  const session = kiroManager.getSession(sessionId)
  if (!session) {
    return c.json({ error: 'Session not found' }, 404)
  }
  
  c.header('Content-Type', 'text/event-stream')
  c.header('Cache-Control', 'no-cache')
  c.header('Connection', 'keep-alive')
  
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder()
      
      const sendEvent = (event: string, data: any) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
        } catch {}
      }
      
      sendEvent('server.connected', { type: 'server.connected', sessionId })
      
      const onMessage = (data: any) => sendEvent('message', data)
      const onInfo = (data: any) => sendEvent('info', data)
      
      session.emitter.on('message', onMessage)
      session.emitter.on('info', onInfo)
      
      const heartbeat = setInterval(() => sendEvent('server.heartbeat', { type: 'server.heartbeat' }), 30000)
      
      return () => {
        clearInterval(heartbeat)
        session.emitter.off('message', onMessage)
        session.emitter.off('info', onInfo)
      }
    }
  })
  
  return c.body(stream)
})

app.get('/global/session/:id/messages', async (c) => {
  try {
    const sessionId = c.req.param('id')
    const sessionManager = SessionManager.getInstance()
    const messages = sessionManager.getMessages(sessionId)
    return c.json(messages)
  } catch (error) {
    logger.error('[Get messages failed]', error)
    return c.json({ error: 'Failed to get messages' }, 500)
  }
})

app.get('/global/agent/:agentId/sessions', async (c) => {
  try {
    const agentId = c.req.param('agentId')
    const sessionManager = SessionManager.getInstance()
    const sessions = sessionManager.getSessionsByAgent(agentId)
    return c.json(sessions)
  } catch (error) {
    logger.error('[Get agent sessions failed]', error)
    return c.json({ error: 'Failed to get sessions' }, 500)
  }
})

process.on('SIGINT', async () => {
  logger.info('Shutting down...')
  orchestrator.stop()
  delegationMCP.stop()
  db.close()
  process.exit(0)
})

try {
  logger.info('Initializing Starfield Core...')
  logger.info(`Starting API server on http://${HOST}:${CORE_PORT}`)
  
  const { serve } = await import('@hono/node-server')
  const { Server } = await import('socket.io')
  
  const server = serve({
    fetch: app.fetch.bind(app),
    port: CORE_PORT,
    hostname: HOST
  }, (info) => {
    logger.info(`✓ API ready at http://${info.address}:${info.port}`)
  })
  
  // Setup Socket.IO
  const io = new Server(server, {
    cors: {
      origin: ['http://localhost:3000', 'http://localhost:5173'],
      methods: ['GET', 'POST']
    }
  })
  
  io.on('connection', (socket) => {
    const agentIds: string[] = socket.handshake.query.agents 
      ? (socket.handshake.query.agents as string).split(',') 
      : []
    
    const clientId = wsManager.addClient(socket as any, agentIds)
    
    socket.on('subscribe', (data: { agentIds: string[] }) => {
      wsManager.subscribe(clientId, data.agentIds)
    })
    
    socket.on('unsubscribe', (data: { agentIds: string[] }) => {
      wsManager.unsubscribe(clientId, data.agentIds)
    })
    
    socket.on('get_history', (data: { sessionId: string }) => {
      wsManager.sendSessionHistory(clientId, data.sessionId)
    })
    
    socket.on('disconnect', () => {
      wsManager.removeClient(clientId)
    })
  })
  
  logger.info(`✓ Socket.IO ready at ws://${HOST}:${CORE_PORT}`)
} catch (error) {
  logger.error('Failed to start server:', error)
  process.exit(1)
}
