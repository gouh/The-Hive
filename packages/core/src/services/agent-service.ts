import type { AgentProvider, AgentSession, AgentMessage } from './agent-provider.interface'
import { KiroAdapter } from './kiro-adapter'
import { SessionManager } from './session-manager'
import { WSManager } from './ws-manager'
import { AgentRegistry } from './agent-registry'
import { logger } from '../utils/logger'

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
      providerSession.id,
      { skills: params.skills, personality: params.personality, initialPrompt: params.initialPrompt }
    )

    // Track provider for this session
    this.sessionToProvider.set(dbSession.id, providerName)

    // Listen to provider events and broadcast via WebSocket (only once)
    this.setupProviderListeners(provider, providerSession.id, dbSession.id, params.agentId)

    this.wsManager.notifySessionCreated(params.agentId, dbSession.id)

    return {
      session: providerSession,
      publicId: dbSession.id
    }
  }

  private setupProviderListeners(provider: AgentProvider, providerSessionId: string, publicSessionId: string, agentId: string): void {
    if (this.sessionListeners.has(providerSessionId)) return
    this.sessionListeners.set(providerSessionId, true)

    provider.onMessage(providerSessionId, (message) => {
      const bufferKey = `${publicSessionId}-${message.type}`

      if (message.type === 'assistant') {
        const existing = this.messageBuffers.get(bufferKey)

        if (existing) {
          existing.content += message.content
        } else {
          this.messageBuffers.set(bufferKey, {
            type: message.type,
            content: message.content,
            startTime: Date.now()
          })
        }

        const existingTimer = this.flushTimers.get(bufferKey)
        if (existingTimer) clearTimeout(existingTimer)

        const timer = setTimeout(() => {
          const buffered = this.messageBuffers.get(bufferKey)
          if (buffered) {
            const messageObj = { type: buffered.type, content: buffered.content, metadata: message.metadata }
            this.sessionManager.addMessage(publicSessionId, buffered.type, JSON.stringify(messageObj), message.metadata)
            this.messageBuffers.delete(bufferKey)
            this.flushTimers.delete(bufferKey)
          }
        }, 500)

        this.flushTimers.set(bufferKey, timer)
      } else {
        const messageObj = { type: message.type, content: message.content, metadata: message.metadata }
        this.sessionManager.addMessage(publicSessionId, message.type, JSON.stringify(messageObj), message.metadata)
      }

      this.wsManager.broadcastSessionMessage(agentId, publicSessionId, message)

      // Save delegation results to agent memory for long-term context
      if (message.metadata?.delegation && message.content.trim()) {
        try {
          const registry = AgentRegistry.getInstance()
          registry.addMemory(agentId, 'learning', `Delegation result: ${message.content.substring(0, 500)}`, publicSessionId)

          // Also save the delegation message to the subagent's session
          // Parse subagent name from content like "Invoking subagent: hive-pedro"
          const subMatch = message.content.match(/(?:Invoking subagent|subagent)[:\s]+(\S+)/i)
          if (subMatch) {
            const subName = subMatch[1].replace(/^hive-/, '')
            const allAgents = registry.getAllAgents()
            const subAgent = allAgents.find(a => a.name.toLowerCase() === subName.toLowerCase())
            if (subAgent) {
              // Find or create a session for the subagent
              const subSessions = this.sessionManager.getSessionsByAgent(subAgent.id)
              let subSessionId = subSessions[0]?.id
              if (!subSessionId) {
                const subSession = this.sessionManager.createSession(subAgent.id, subAgent.directory || 'default', `${subAgent.name} - delegated tasks`)
                subSessionId = subSession.id
              }
              // Save the delegation message in the subagent's session
              const delegationMsg = { type: 'system', content: `[From boss] ${message.content}` }
              this.sessionManager.addMessage(subSessionId, 'system', JSON.stringify(delegationMsg), { fromBoss: agentId })
            }
          }
        } catch (e) {
          logger.error('[AgentService] Failed to save delegation context:', e)
        }
      }
    })

    provider.onStatusChange(providerSessionId, (status) => {
      this.sessionManager.updateSessionStatus(publicSessionId, status)
      this.wsManager.updateAgentStatus(agentId, publicSessionId, status)
    })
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

    // Rehydrate session if provider lost it (e.g. after server restart)
    if (!provider.getSession(providerSessionId)) {
      const creationParams = this.sessionManager.getSessionCreationParams(publicSessionId)
      if (!creationParams) {
        throw new Error('Session metadata not found. Please create a new session.')
      }

      const dbSession = this.sessionManager.getSession(publicSessionId)
      const providerSession = await provider.createSession({
        agentId: dbSession!.agentId,
        directory: creationParams.directory,
        title: creationParams.title,
        skills: creationParams.skills,
        personality: creationParams.personality,
        initialPrompt: creationParams.initialPrompt
      })

      // Update the provider session ID in DB
      providerSessionId = providerSession.id
      this.sessionManager.updateProviderSessionId(publicSessionId, providerSessionId)

      // Re-attach event listeners
      this.setupProviderListeners(provider, providerSessionId, publicSessionId, dbSession!.agentId)

      logger.info('[AgentService] Rehydrated session', { publicSessionId, providerSessionId })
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

  getSessionStatus(publicSessionId: string): 'idle' | 'working' | 'error' | null {
    const session = this.sessionManager.getSession(publicSessionId)
    return session?.status || null
  }
}
