import { EventEmitter } from 'events'
import type { AgentProvider, AgentSession, AgentMessage } from './agent-provider.interface'
import { kiroManager } from './kiro-manager'

export class KiroAdapter implements AgentProvider {
  readonly name = 'kiro'
  private sessions = new Map<string, AgentSession>()
  private emitters = new Map<string, EventEmitter>()
  private messageBuffers = new Map<string, { content: string; timer: NodeJS.Timeout | null }>()

  async createSession(params: {
    agentId: string
    directory: string
    title: string
    skills?: string[]
    personality?: string
    initialPrompt?: string
  }): Promise<AgentSession> {
    const kiroSession = await kiroManager.createSession(
      params.directory,
      params.title,
      params.skills || [],
      params.initialPrompt || '',
      params.personality || 'Custom'
    )

    const session: AgentSession = {
      id: kiroSession.id,
      agentId: params.agentId,
      directory: params.directory,
      title: params.title,
      provider: 'kiro',
      status: 'idle',
      createdAt: Date.now(),
      updatedAt: Date.now()
    }

    this.sessions.set(session.id, session)
    this.emitters.set(session.id, kiroSession.emitter)
    this.messageBuffers.set(session.id, { content: '', timer: null })

    // Listen to Kiro events and normalize
    kiroSession.emitter.on('message', (data) => {
      this.updateStatus(session.id, 'working')
      
      if (data.type === 'user') {
        this.emitMessage(session.id, {
          type: 'user',
          content: data.content,
          timestamp: data.timestamp || Date.now()
        })
      } else if (data.type === 'delegation') {
        // Delegation messages: flush buffer first, then emit immediately
        this.flushBuffer(session.id)
        this.emitMessage(session.id, {
          type: 'assistant',
          content: data.content,
          timestamp: data.timestamp || Date.now(),
          metadata: { delegation: true, ...data.metadata }
        })
      } else {
        this.bufferMessage(session.id, data.content)
      }
    })

    kiroSession.emitter.on('info', (data) => {
      if (data.type === 'session.idle') {
        this.flushBuffer(session.id)
        this.updateStatus(session.id, 'idle')
      } else if (data.type === 'session.working') {
        this.updateStatus(session.id, 'working')
      }
    })

    return session
  }

  private bufferMessage(sessionId: string, content: string): void {
    const buffer = this.messageBuffers.get(sessionId)
    if (!buffer) return

    buffer.content += content

    // Clear existing timer
    if (buffer.timer) {
      clearTimeout(buffer.timer)
    }

    // Set timer to flush after 2 seconds of inactivity
    buffer.timer = setTimeout(() => {
      this.flushBuffer(sessionId)
    }, 2000)
  }

  private flushBuffer(sessionId: string): void {
    const buffer = this.messageBuffers.get(sessionId)
    if (!buffer || !buffer.content.trim()) return

    // Clear timer
    if (buffer.timer) {
      clearTimeout(buffer.timer)
      buffer.timer = null
    }

    const content = buffer.content.trim()
    buffer.content = '' // Clear immediately to prevent double flush

    // Parse content to extract thinking, reasoning, and response
    const parsed = this.parseMessageContent(content)

    // Emit accumulated message with parsed sections
    this.emitMessage(sessionId, {
      type: 'assistant',
      content: parsed.response,
      timestamp: Date.now(),
      metadata: {
        thinking: parsed.thinking,
        reasoning: parsed.reasoning
      }
    })
  }

  private parseMessageContent(content: string): { thinking?: string; reasoning?: string; response: string } {
    const result: { thinking?: string; reasoning?: string; response: string } = {
      response: content
    }

    // Pattern 1: <thinking>...</thinking>
    const thinkingMatch = content.match(/<thinking>([\s\S]*?)<\/thinking>/i)
    if (thinkingMatch) {
      result.thinking = thinkingMatch[1].trim()
      content = content.replace(/<thinking>[\s\S]*?<\/thinking>/gi, '').trim()
    }

    // Pattern 2: <reasoning>...</reasoning>
    const reasoningMatch = content.match(/<reasoning>([\s\S]*?)<\/reasoning>/i)
    if (reasoningMatch) {
      result.reasoning = reasoningMatch[1].trim()
      content = content.replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '').trim()
    }

    // Pattern 3: Markdown-style sections
    const sections = content.split(/\n(?=#{1,3}\s)/g)
    for (const section of sections) {
      if (/^#{1,3}\s*thinking/i.test(section)) {
        result.thinking = section.replace(/^#{1,3}\s*thinking\s*/i, '').trim()
        content = content.replace(section, '').trim()
      } else if (/^#{1,3}\s*reasoning/i.test(section)) {
        result.reasoning = section.replace(/^#{1,3}\s*reasoning\s*/i, '').trim()
        content = content.replace(section, '').trim()
      }
    }

    result.response = content.trim()
    return result
  }

  async sendMessage(sessionId: string, message: string, directory?: string): Promise<void> {
    await kiroManager.sendMessage(sessionId, message, directory)
  }

  async abortSession(sessionId: string): Promise<void> {
    // Flush any pending messages
    this.flushBuffer(sessionId)
    
    await kiroManager.abortSession(sessionId)
    
    // Cleanup
    const buffer = this.messageBuffers.get(sessionId)
    if (buffer?.timer) {
      clearTimeout(buffer.timer)
    }
    
    this.sessions.delete(sessionId)
    this.emitters.delete(sessionId)
    this.messageBuffers.delete(sessionId)
  }

  getSession(sessionId: string): AgentSession | null {
    return this.sessions.get(sessionId) || null
  }

  onMessage(sessionId: string, callback: (message: AgentMessage) => void): () => void {
    const emitter = this.emitters.get(sessionId)
    if (!emitter) return () => {}

    const handler = (msg: AgentMessage) => callback(msg)
    emitter.on('normalized_message', handler)

    return () => {
      emitter.off('normalized_message', handler)
    }
  }

  onStatusChange(sessionId: string, callback: (status: 'idle' | 'working' | 'error') => void): () => void {
    const emitter = this.emitters.get(sessionId)
    if (!emitter) return () => {}

    const handler = (status: 'idle' | 'working' | 'error') => callback(status)
    emitter.on('status_change', handler)

    return () => {
      emitter.off('status_change', handler)
    }
  }

  private updateStatus(sessionId: string, status: 'idle' | 'working' | 'error'): void {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.status = status
      session.updatedAt = Date.now()
      const emitter = this.emitters.get(sessionId)
      emitter?.emit('status_change', status)
    }
  }

  private emitMessage(sessionId: string, message: AgentMessage): void {
    const emitter = this.emitters.get(sessionId)
    emitter?.emit('normalized_message', message)
  }
}
