import type Database from 'better-sqlite3'
import { logger } from '../utils/logger'

export interface SessionMessage {
  id: number
  sessionId: string
  type: string
  content: string
  timestamp: number
  metadata?: Record<string, any>
}

export interface AgentSession {
  id: string
  agentId: string
  directory: string
  title: string
  status: 'idle' | 'working' | 'error'
  createdAt: number
  updatedAt: number
}

export class SessionManager {
  private static instance: SessionManager
  private db: Database.Database

  private constructor(db: Database.Database) {
    this.db = db
  }

  static initialize(db: Database.Database): SessionManager {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager(db)
    }
    return SessionManager.instance
  }

  static getInstance(): SessionManager {
    if (!SessionManager.instance) {
      throw new Error('SessionManager not initialized')
    }
    return SessionManager.instance
  }

  createSession(agentId: string, directory: string, title: string, provider = 'kiro', providerSessionId?: string, creationParams?: { skills?: string[]; personality?: string; initialPrompt?: string }): AgentSession {
    const id = crypto.randomUUID()
    const now = Date.now()

    this.db.prepare(`
      INSERT INTO agent_sessions (id, agent_id, directory, title, status, provider, provider_session_id, skills, personality, initial_prompt, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'idle', ?, ?, ?, ?, ?, ?, ?)
    `).run(id, agentId, directory, title, provider, providerSessionId || null, creationParams?.skills ? JSON.stringify(creationParams.skills) : null, creationParams?.personality || null, creationParams?.initialPrompt || null, now, now)

    logger.info(`Session created: ${id} for agent ${agentId}`)

    return {
      id,
      agentId,
      directory,
      title,
      status: 'idle',
      createdAt: now,
      updatedAt: now
    }
  }

  getSession(sessionId: string): AgentSession | null {
    const row = this.db.prepare(`
      SELECT id, agent_id as agentId, directory, title, status, created_at as createdAt, updated_at as updatedAt
      FROM agent_sessions WHERE id = ?
    `).get(sessionId) as AgentSession | undefined

    return row || null
  }

  getSessionsByAgent(agentId: string): AgentSession[] {
    return this.db.prepare(`
      SELECT id, agent_id as agentId, directory, title, status, created_at as createdAt, updated_at as updatedAt
      FROM agent_sessions WHERE agent_id = ? ORDER BY updated_at DESC
    `).all(agentId) as AgentSession[]
  }

  updateSessionStatus(sessionId: string, status: 'idle' | 'working' | 'error'): void {
    this.db.prepare(`
      UPDATE agent_sessions SET status = ?, updated_at = ? WHERE id = ?
    `).run(status, Date.now(), sessionId)
  }

  addMessage(sessionId: string, type: string, content: string, metadata?: Record<string, any>): SessionMessage {
    const timestamp = Date.now()
    const result = this.db.prepare(`
      INSERT INTO session_messages (session_id, type, content, timestamp, metadata)
      VALUES (?, ?, ?, ?, ?)
    `).run(sessionId, type, content, timestamp, metadata ? JSON.stringify(metadata) : null)

    this.db.prepare(`UPDATE agent_sessions SET updated_at = ? WHERE id = ?`).run(timestamp, sessionId)

    return {
      id: result.lastInsertRowid as number,
      sessionId,
      type,
      content,
      timestamp,
      metadata
    }
  }

  getMessages(sessionId: string, limit = 1000): SessionMessage[] {
    const rows = this.db.prepare(`
      SELECT id, session_id as sessionId, type, content, timestamp, metadata
      FROM session_messages WHERE session_id = ? ORDER BY timestamp ASC LIMIT ?
    `).all(sessionId, limit) as any[]

    return rows.map(row => ({
      ...row,
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined
    }))
  }

  deleteSession(sessionId: string): void {
    this.db.prepare(`DELETE FROM agent_sessions WHERE id = ?`).run(sessionId)
    logger.info(`Session deleted: ${sessionId}`)
  }

  getProviderSessionId(agentSessionId: string): string | undefined {
    const row = this.db.prepare(`
      SELECT provider_session_id FROM agent_sessions WHERE id = ?
    `).get(agentSessionId) as { provider_session_id: string | null } | undefined
    
    return row?.provider_session_id || undefined
  }

  getProviderName(agentSessionId: string): string | undefined {
    const row = this.db.prepare(`
      SELECT provider FROM agent_sessions WHERE id = ?
    `).get(agentSessionId) as { provider: string } | undefined
    
    return row?.provider
  }

  getSessionCreationParams(agentSessionId: string): { directory: string; title: string; skills?: string[]; personality?: string; initialPrompt?: string } | undefined {
    const row = this.db.prepare(`
      SELECT directory, title, skills, personality, initial_prompt FROM agent_sessions WHERE id = ?
    `).get(agentSessionId) as { directory: string; title: string; skills: string | null; personality: string | null; initial_prompt: string | null } | undefined

    if (!row) return undefined

    return {
      directory: row.directory,
      title: row.title,
      skills: row.skills ? JSON.parse(row.skills) : undefined,
      personality: row.personality || undefined,
      initialPrompt: row.initial_prompt || undefined
    }
  }

  updateProviderSessionId(agentSessionId: string, providerSessionId: string): void {
    this.db.prepare(`UPDATE agent_sessions SET provider_session_id = ?, updated_at = ? WHERE id = ?`)
      .run(providerSessionId, Date.now(), agentSessionId)
  }
}
