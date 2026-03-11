import { EventEmitter } from 'events'

export interface AgentMessage {
  type: 'user' | 'assistant' | 'system' | 'tool' | 'error'
  content: string
  timestamp: number
  metadata?: Record<string, any>
}

export interface AgentSession {
  id: string
  agentId: string
  directory: string
  title: string
  provider: 'kiro' | 'custom'
  status: 'idle' | 'working' | 'error'
  createdAt: number
  updatedAt: number
}

export interface AgentProvider {
  readonly name: string
  
  createSession(params: {
    agentId: string
    directory: string
    title: string
    skills?: string[]
    personality?: string
    initialPrompt?: string
  }): Promise<AgentSession>
  
  sendMessage(sessionId: string, message: string, directory?: string): Promise<void>
  
  abortSession(sessionId: string): Promise<void>
  
  getSession(sessionId: string): AgentSession | null
  
  onMessage(sessionId: string, callback: (message: AgentMessage) => void): () => void
  
  onStatusChange(sessionId: string, callback: (status: 'idle' | 'working' | 'error') => void): () => void
}
