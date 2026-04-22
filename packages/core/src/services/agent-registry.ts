import type Database from 'better-sqlite3'
import { logger } from '../utils/logger'
import { getKiroHome } from '../utils/bootstrap'
import { mkdirSync, writeFileSync, unlinkSync } from 'fs'
import { join } from 'path'

export interface PersistentAgent {
  id: string
  name: string
  emoji: string
  personality: string
  character: string
  areaId: string | null
  directory: string | null
  parentId: string | null
  positionX: number
  positionZ: number
  status: 'idle' | 'working' | 'error'
  systemPrompt: string | null
  skills: string[]
  config: Record<string, any>
  createdAt: number
  updatedAt: number
}

export interface AgentMemoryEntry {
  id: number
  agentId: string
  type: 'learning' | 'preference' | 'fact' | 'error'
  content: string
  sourceSession: string | null
  relevance: number
  createdAt: number
}

export class AgentRegistry {
  private static instance: AgentRegistry
  private db: Database.Database

  private constructor(db: Database.Database) {
    this.db = db
  }

  static initialize(db: Database.Database): AgentRegistry {
    if (!AgentRegistry.instance) {
      AgentRegistry.instance = new AgentRegistry(db)
    }
    return AgentRegistry.instance
  }

  static getInstance(): AgentRegistry {
    if (!AgentRegistry.instance) throw new Error('AgentRegistry not initialized')
    return AgentRegistry.instance
  }

  // --- Agent CRUD ---

  createAgent(params: {
    name: string
    emoji?: string
    personality?: string
    character?: string
    areaId?: string
    directory?: string
    parentId?: string
    positionX?: number
    positionZ?: number
    systemPrompt?: string
    skills?: string[]
    config?: Record<string, any>
  }): PersistentAgent {
    const id = crypto.randomUUID()
    const now = Date.now()

    this.db.prepare(`
      INSERT INTO agents (id, name, emoji, personality, character, area_id, directory, parent_id, position_x, position_z, status, system_prompt, skills, config, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'idle', ?, ?, ?, ?, ?)
    `).run(
      id, params.name, params.emoji || '🤖', params.personality || 'custom',
      params.character || 'character_11', params.areaId || null, params.directory || null,
      params.parentId || null, params.positionX || 0, params.positionZ || 0,
      params.systemPrompt || null, JSON.stringify(params.skills || []),
      JSON.stringify(params.config || {}), now, now
    )

    logger.info(`[AgentRegistry] Agent created: ${id} (${params.name})`)
    const agent = this.getAgent(id)!
    this.syncToKiro(agent)

    // If this agent has a parent (boss), re-sync the boss so it knows about the new subagent
    if (agent.parentId) {
      const boss = this.getAgent(agent.parentId)
      if (boss) this.syncToKiro(boss)
    }

    return agent
  }

  getAgent(id: string): PersistentAgent | null {
    const row = this.db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as any
    return row ? this.mapRow(row) : null
  }

  getAllAgents(): PersistentAgent[] {
    const rows = this.db.prepare('SELECT * FROM agents ORDER BY created_at ASC').all() as any[]
    return rows.map(r => this.mapRow(r))
  }

  getAgentsByArea(areaId: string): PersistentAgent[] {
    const rows = this.db.prepare('SELECT * FROM agents WHERE area_id = ? ORDER BY created_at ASC').all(areaId) as any[]
    return rows.map(r => this.mapRow(r))
  }

  getSubAgents(parentId: string): PersistentAgent[] {
    const rows = this.db.prepare('SELECT * FROM agents WHERE parent_id = ? ORDER BY created_at ASC').all(parentId) as any[]
    return rows.map(r => this.mapRow(r))
  }

  updateAgent(id: string, updates: Partial<Pick<PersistentAgent, 'name' | 'emoji' | 'personality' | 'character' | 'areaId' | 'directory' | 'parentId' | 'positionX' | 'positionZ' | 'systemPrompt' | 'skills' | 'config'>>): PersistentAgent | null {
    const fields: string[] = []
    const values: any[] = []

    if (updates.name !== undefined) { fields.push('name = ?'); values.push(updates.name) }
    if (updates.emoji !== undefined) { fields.push('emoji = ?'); values.push(updates.emoji) }
    if (updates.personality !== undefined) { fields.push('personality = ?'); values.push(updates.personality) }
    if (updates.character !== undefined) { fields.push('character = ?'); values.push(updates.character) }
    if (updates.areaId !== undefined) { fields.push('area_id = ?'); values.push(updates.areaId) }
    if (updates.directory !== undefined) { fields.push('directory = ?'); values.push(updates.directory) }
    if (updates.parentId !== undefined) { fields.push('parent_id = ?'); values.push(updates.parentId) }
    if (updates.positionX !== undefined) { fields.push('position_x = ?'); values.push(updates.positionX) }
    if (updates.positionZ !== undefined) { fields.push('position_z = ?'); values.push(updates.positionZ) }
    if (updates.systemPrompt !== undefined) { fields.push('system_prompt = ?'); values.push(updates.systemPrompt) }
    if (updates.skills !== undefined) { fields.push('skills = ?'); values.push(JSON.stringify(updates.skills)) }
    if (updates.config !== undefined) { fields.push('config = ?'); values.push(JSON.stringify(updates.config)) }

    if (fields.length === 0) return this.getAgent(id)

    fields.push('updated_at = ?')
    values.push(Date.now())
    values.push(id)

    this.db.prepare(`UPDATE agents SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return this.getAgent(id)
  }

  setAgentStatus(id: string, status: 'idle' | 'working' | 'error'): void {
    this.db.prepare('UPDATE agents SET status = ?, updated_at = ? WHERE id = ?').run(status, Date.now(), id)
  }

  deleteAgent(id: string): void {
    this.removeFromKiro(id)
    this.db.prepare('DELETE FROM agents WHERE id = ?').run(id)
    logger.info(`[AgentRegistry] Agent deleted: ${id}`)
  }

  // --- Agent Memory ---

  addMemory(agentId: string, type: AgentMemoryEntry['type'], content: string, sourceSession?: string): AgentMemoryEntry {
    const now = Date.now()
    const result = this.db.prepare(`
      INSERT INTO agent_memory (agent_id, type, content, source_session, relevance, created_at)
      VALUES (?, ?, ?, ?, 1.0, ?)
    `).run(agentId, type, content, sourceSession || null, now)

    return { id: result.lastInsertRowid as number, agentId, type, content, sourceSession: sourceSession || null, relevance: 1.0, createdAt: now }
  }

  getMemory(agentId: string, opts?: { type?: string; limit?: number; minRelevance?: number }): AgentMemoryEntry[] {
    let sql = 'SELECT * FROM agent_memory WHERE agent_id = ?'
    const params: any[] = [agentId]

    if (opts?.type) { sql += ' AND type = ?'; params.push(opts.type) }
    if (opts?.minRelevance) { sql += ' AND relevance >= ?'; params.push(opts.minRelevance) }

    sql += ' ORDER BY relevance DESC, created_at DESC'

    if (opts?.limit) { sql += ' LIMIT ?'; params.push(opts.limit) }

    return this.db.prepare(sql).all(...params) as AgentMemoryEntry[]
  }

  decayMemory(agentId: string, factor = 0.95): void {
    this.db.prepare('UPDATE agent_memory SET relevance = relevance * ? WHERE agent_id = ?').run(factor, agentId)
    // Cleanup very low relevance entries
    this.db.prepare('DELETE FROM agent_memory WHERE agent_id = ? AND relevance < 0.01').run(agentId)
  }

  // --- Sync to ~/.kiro/agents/ ---
  syncAllToKiro(): void {
    const agents = this.getAllAgents()
    for (const agent of agents) {
      // Reset all agents to idle on startup
      if (agent.status === 'working') this.setAgentStatus(agent.id, 'idle')
      this.syncToKiro(agent)
    }
    logger.info(`[AgentRegistry] Synced ${agents.length} agents to ~/.kiro/agents/`)
  }

  private get kiroAgentsDir(): string {
    return join(getKiroHome(), 'agents')
  }

  private syncToKiro(agent: PersistentAgent): void {
    try {
      mkdirSync(this.kiroAgentsDir, { recursive: true })

      const isBoss = agent.personality.toLowerCase() === 'boss'
      const kiroHome = getKiroHome()

      const config: Record<string, any> = {
        name: agent.name.toLowerCase().replace(/\s+/g, '-'),
        description: `${agent.name} — ${agent.personality} agent. ${agent.skills.length ? 'Skills: ' + agent.skills.join(', ') : ''}`,
        prompt: agent.systemPrompt || `Your name is ${agent.name}. You are a ${agent.personality} personality AI agent. Always introduce yourself as ${agent.name} when asked.`,
        mcpServers: {},
        tools: ['*'],
        allowedTools: ['*'],
        resources: [],
        includeMcpJson: true,
      }

      if (isBoss) {
        const delegatePort = process.env.DELEGATE_MCP_PORT || '5004'
        const subs = this.getSubAgents(agent.id)
        const subList = subs.map(s => `- ${s.name} (${s.personality}) — Skills: ${s.skills.join(', ') || 'general'}`).join('\n')

        config.description = `${agent.name} — Boss agent that manages subagents. Skills: ${agent.skills.join(', ') || 'general'}. Has ${subs.length} subagent(s).`

        config.prompt = agent.systemPrompt || `You are ${agent.name}, a Boss agent in The Hive system.

## Your Identity
- Name: ${agent.name}
- Role: Boss (team lead)
- Skills: ${agent.skills.join(', ') || 'general'}

## Your Team
${subList || 'No subagents assigned yet.'}

When the user asks you to tell or ask any of your subagents to do something, use the starfield-delegation MCP tools. Call list_subagents first to verify availability, then delegate_task. Never ask the user to confirm which agent — match the name and delegate immediately.`

        config.mcpServers['starfield-delegation'] = {
          type: 'http',
          url: `http://localhost:${delegatePort}/mcp`,
          autoApprove: ['delegate_task', 'list_subagents', 'check_task_status', 'get_task_result', 'wait_for_task']
        }

        config.resources = [
          `file://${join(kiroHome, 'skills', 'boss-delegation', 'SKILL.md')}`
        ]

        // On spawn, auto-load subagent list so boss has context immediately
        config.hooks = {
          agentSpawn: [
            { command: `curl -s -X POST http://localhost:${delegatePort}/mcp -H 'Content-Type: application/json' -H 'Accept: text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_subagents","arguments":{}}}'` }
          ]
        }

        if (subs.length > 0) {
          config.toolsSettings = {
            subagent: {
              availableAgents: subs.map(s => `hive-${s.name.toLowerCase().replace(/\s+/g, '-')}`),
              trustedAgents: subs.map(s => `hive-${s.name.toLowerCase().replace(/\s+/g, '-')}`)
            }
          }
        }
      }

      const filePath = join(this.kiroAgentsDir, `hive-${agent.name.toLowerCase().replace(/\s+/g, '-')}.json`)
      writeFileSync(filePath, JSON.stringify(config, null, 2))
      logger.info(`[AgentRegistry] Synced to Kiro: ${filePath}`)
    } catch (e) {
      logger.error('[AgentRegistry] Failed to sync to Kiro:', e)
    }
  }

  private removeFromKiro(id: string): void {
    try {
      const agent = this.getAgent(id)
      if (!agent) return
      const filePath = join(this.kiroAgentsDir, `hive-${agent.name.toLowerCase().replace(/\s+/g, '-')}.json`)
      unlinkSync(filePath)
      logger.info(`[AgentRegistry] Removed from Kiro: ${filePath}`)
    } catch {}
  }

  // --- Helpers ---

  private mapRow(row: any): PersistentAgent {
    return {
      id: row.id,
      name: row.name,
      emoji: row.emoji,
      personality: row.personality,
      character: row.character,
      areaId: row.area_id,
      directory: row.directory,
      parentId: row.parent_id,
      positionX: row.position_x,
      positionZ: row.position_z,
      status: row.status,
      systemPrompt: row.system_prompt,
      skills: row.skills ? JSON.parse(row.skills) : [],
      config: row.config ? JSON.parse(row.config) : {},
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }
}
