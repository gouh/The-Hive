import type { Socket } from 'socket.io'
import { logger } from '../utils/logger'
import { eventBus } from '../utils/event-bus'
import { SessionManager } from './session-manager'

interface WSClient {
  id: string
  ws: Socket
  agentIds: Set<string>
}

interface AgentState {
  agentId: string
  sessionId?: string
  status: 'idle' | 'working' | 'error'
  lastActivity: number
}

export interface WSMessage {
  type: 'agent.status' | 'session.message' | 'session.created' | 'session.history' | 'subscribe' | 'unsubscribe'
  agentId?: string
  sessionId?: string
  status?: 'idle' | 'working' | 'error'
  message?: any
  data?: any
}

export class WSManager {
  private static instance: WSManager
  private clients = new Map<string, WSClient>()
  private agentStates = new Map<string, AgentState>()
  private sessionManager: SessionManager

  private constructor() {
    this.sessionManager = SessionManager.getInstance()

    // Listen for task events and broadcast to all clients
    eventBus.on('task.completed', (data) => {
      this.broadcastAll({ type: 'task.completed' as any, data })
    })
    eventBus.on('task.failed', (data) => {
      this.broadcastAll({ type: 'task.failed' as any, data })
    })
  }

  static getInstance(): WSManager {
    if (!WSManager.instance) {
      WSManager.instance = new WSManager()
    }
    return WSManager.instance
  }

  addClient(ws: Socket, agentIds: string[] = []): string {
    const id = crypto.randomUUID()
    const client: WSClient = {
      id,
      ws,
      agentIds: new Set(agentIds)
    }
    
    this.clients.set(id, client)
    logger.info(`WS client connected: ${id}, watching ${agentIds.length} agents`)

    // Send current state for subscribed agents
    agentIds.forEach(agentId => {
      const state = this.agentStates.get(agentId)
      if (state) {
        this.sendToClient(client, {
          type: 'agent.status',
          agentId: state.agentId,
          sessionId: state.sessionId,
          status: state.status
        })
      }
    })

    return id
  }

  removeClient(clientId: string): void {
    this.clients.delete(clientId)
    logger.info(`WS client disconnected: ${clientId}`)
  }

  subscribe(clientId: string, agentIds: string[]): void {
    const client = this.clients.get(clientId)
    if (!client) return

    agentIds.forEach(id => client.agentIds.add(id))
    logger.info(`Client ${clientId} subscribed to agents: ${agentIds.join(', ')}`)

    // Send current state
    agentIds.forEach(agentId => {
      const state = this.agentStates.get(agentId)
      if (state) {
        this.sendToClient(client, {
          type: 'agent.status',
          agentId: state.agentId,
          sessionId: state.sessionId,
          status: state.status
        })
      }
    })
  }

  unsubscribe(clientId: string, agentIds: string[]): void {
    const client = this.clients.get(clientId)
    if (!client) return

    agentIds.forEach(id => client.agentIds.delete(id))
    logger.info(`Client ${clientId} unsubscribed from agents: ${agentIds.join(', ')}`)
  }

  updateAgentStatus(agentId: string, sessionId: string | undefined, status: 'idle' | 'working' | 'error'): void {
    const state: AgentState = {
      agentId,
      sessionId,
      status,
      lastActivity: Date.now()
    }
    
    this.agentStates.set(agentId, state)

    if (sessionId) {
      this.sessionManager.updateSessionStatus(sessionId, status)
    }

    this.broadcast({
      type: 'agent.status',
      agentId,
      sessionId,
      status
    }, agentId)

    logger.info(`Agent ${agentId} status: ${status}`)
  }

  broadcastSessionMessage(agentId: string, sessionId: string, message: any): void {
    // Don't persist here - agent-service already handles persistence
    
    // Broadcast to clients
    this.broadcast({
      type: 'session.message',
      agentId,
      sessionId,
      message
    }, agentId)
  }

  notifySessionCreated(agentId: string, sessionId: string): void {
    this.broadcast({
      type: 'session.created',
      agentId,
      sessionId
    }, agentId)
  }

  sendSessionHistory(clientId: string, sessionId: string): void {
    const client = this.clients.get(clientId)
    if (!client) return

    const messages = this.sessionManager.getMessages(sessionId)
    
    this.sendToClient(client, {
      type: 'session.history',
      sessionId,
      data: messages.map(msg => {
        let parsedContent
        try {
          parsedContent = JSON.parse(msg.content)
        } catch {
          // If not JSON, treat as plain text (legacy format)
          parsedContent = { type: msg.type, content: msg.content }
        }
        return {
          id: msg.id,
          sessionId: msg.sessionId,
          timestamp: msg.timestamp,
          message: parsedContent
        }
      })
    })
  }

  private broadcast(message: WSMessage, agentId?: string): void {
    this.clients.forEach(client => {
      if (!agentId || client.agentIds.has(agentId)) {
        try { client.ws.emit('message', message) } catch (error) {
          logger.error(`Failed to send to client ${client.id}:`, error)
        }
      }
    })
  }

  broadcastAll(message: any): void {
    this.clients.forEach(client => {
      try { client.ws.emit('message', message) } catch {}
    })
  }

  private sendToClient(client: WSClient, message: WSMessage): void {
    try {
      client.ws.emit('message', message)
    } catch (error) {
      logger.error(`Failed to send to client ${client.id}:`, error)
    }
  }

  getAgentState(agentId: string): AgentState | null {
    return this.agentStates.get(agentId) || null
  }

  getClientCount(): number {
    return this.clients.size
  }
}
