import type { AgentProvider, AgentSession, AgentMessage } from './agent-provider.interface'
import { KiroAdapter } from './kiro-adapter'
import { SessionManager } from './session-manager'
import { WSManager } from './ws-manager'

export class AgentService {
  private static instance: AgentService
  private providers = new Map<string, AgentProvider>()
  private sessionToProvider = new Map<string, string>()
  private sessionListeners = new Map<string, boolean>() // Track if listeners are already set
  private messageBuffers = new Map<string, { type: string; content: string; startTime: number }>()
  private flushTimers = new Map<string, NodeJS.Timeout>()
  private sessionManager: SessionManager
  private wsManager: WSManager

  private constructor() {
    this.sessionManager = SessionManager.getInstance()
    this.wsManager = WSManager.getInstance()
    
    // Register providers
    this.registerProvider(new KiroAdapter())
  }

  static getInstance(): AgentService {
    if (!AgentService.instance) {
      AgentService.instance = new AgentService()
    }
    return AgentService.instance
  }

  registerProvider(provider: AgentProvider): void {
    this.providers.set(provider.name, provider)
  }

  async createSession(params: {
    agentId: string
    directory: string
    title: string
    skills?: string[]
    personality?: string
    initialPrompt?: string
    provider?: string
  }): Promise<{ session: AgentSession; publicId: string }> {
    const providerName = params.provider || 'kiro'
    const provider = this.providers.get(providerName)
    
    if (!provider) {
      throw new Error(`Provider ${providerName} not found`)
    }

    // Create session with provider
    const providerSession = await provider.createSession(params)

    // Persist in database with provider mapping
    const dbSession = this.sessionManager.createSession(
      params.agentId,
      params.directory,
      params.title,
      providerName,
      providerSession.id
    )

    // Track provider for this session
    this.sessionToProvider.set(dbSession.id, providerName)

    // Listen to provider events and broadcast via WebSocket (only once)
    if (!this.sessionListeners.has(providerSession.id)) {
      this.sessionListeners.set(providerSession.id, true)
      
      provider.onMessage(providerSession.id, (message) => {
        const bufferKey = `${dbSession.id}-${message.type}`
        
        // For assistant messages, buffer them to avoid saving every chunk
        if (message.type === 'assistant') {
          const existing = this.messageBuffers.get(bufferKey)
          
          if (existing) {
            // Append to existing buffer
            existing.content += message.content
          } else {
            // Start new buffer
            this.messageBuffers.set(bufferKey, {
              type: message.type,
              content: message.content,
              startTime: Date.now()
            })
          }
          
          // Clear existing timer
          const existingTimer = this.flushTimers.get(bufferKey)
          if (existingTimer) clearTimeout(existingTimer)
          
          // Set new timer to flush after 500ms of inactivity
          const timer = setTimeout(() => {
            const buffered = this.messageBuffers.get(bufferKey)
            if (buffered) {
              // Save as JSON to match WebSocket format
              const messageObj = { type: buffered.type, content: buffered.content, metadata: message.metadata }
              this.sessionManager.addMessage(dbSession.id, buffered.type, JSON.stringify(messageObj), message.metadata)
              this.messageBuffers.delete(bufferKey)
              this.flushTimers.delete(bufferKey)
            }
          }, 500)
          
          this.flushTimers.set(bufferKey, timer)
        } else {
          // For non-assistant messages (user, system, tool, error), save immediately as JSON
          const messageObj = { type: message.type, content: message.content, metadata: message.metadata }
          this.sessionManager.addMessage(dbSession.id, message.type, JSON.stringify(messageObj), message.metadata)
        }
        
        // Always broadcast for real-time updates
        this.wsManager.broadcastSessionMessage(params.agentId, dbSession.id, message)
      })

      provider.onStatusChange(providerSession.id, (status) => {
        this.sessionManager.updateSessionStatus(dbSession.id, status)
        this.wsManager.updateAgentStatus(params.agentId, dbSession.id, status)
      })
    }

    this.wsManager.notifySessionCreated(params.agentId, dbSession.id)

    return {
      session: providerSession,
      publicId: dbSession.id
    }
  }

  async sendMessage(publicSessionId: string, message: string): Promise<void> {
    let providerSessionId = this.sessionManager.getProviderSessionId(publicSessionId)
    let providerName = this.sessionManager.getProviderName(publicSessionId)

    // Fallback for legacy sessions
    if (!providerSessionId || !providerName) {
      const dbSession = this.sessionManager.getSession(publicSessionId)
      if (!dbSession) {
        throw new Error('Session not found or expired. Please create a new session.')
      }
      providerSessionId = publicSessionId
      providerName = 'kiro'
    }

    const provider = this.providers.get(providerName)
    if (!provider) {
      throw new Error(`Provider ${providerName} not available`)
    }

    // Get session directory from DB
    const dbSession = this.sessionManager.getSession(publicSessionId)
    const directory = dbSession?.directory

    // Save user message to DB
    this.sessionManager.addMessage(publicSessionId, 'user', message)

    await provider.sendMessage(providerSessionId, message, directory)
  }

  async abortSession(publicSessionId: string): Promise<void> {
    let providerSessionId = this.sessionManager.getProviderSessionId(publicSessionId)
    let providerName = this.sessionManager.getProviderName(publicSessionId)

    // Fallback for legacy sessions
    if (!providerSessionId || !providerName) {
      providerSessionId = publicSessionId
      providerName = 'kiro'
    }

    const provider = this.providers.get(providerName)
    if (!provider) {
      throw new Error(`Provider ${providerName} not available`)
    }

    await provider.abortSession(providerSessionId)
    this.sessionToProvider.delete(publicSessionId)
    this.sessionListeners.delete(providerSessionId)
  }

  getMessages(publicSessionId: string, limit = 1000): AgentMessage[] {
    const messages = this.sessionManager.getMessages(publicSessionId, limit)
    return messages.map(msg => ({
      type: msg.type as any,
      content: msg.content,
      timestamp: msg.timestamp,
      metadata: msg.metadata
    }))
  }
}
