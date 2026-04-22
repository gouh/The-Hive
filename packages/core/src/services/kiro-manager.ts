import { spawn } from 'child_process'
import { EventEmitter } from 'events'
import { logger } from '../utils/logger'
import { getProjectAgentTemplatesDir, getProjectSkillsDir, getKiroHome } from '../utils/bootstrap'
import path from 'path'
import fs from 'fs/promises'

interface KiroSession {
  id: string
  directory: string
  process: any
  emitter: EventEmitter
  hasMessages: boolean
}

const SKILLS_DIR = getProjectSkillsDir()
const AGENTS_DIR = getProjectAgentTemplatesDir()

export class KiroManager {
  private sessions: Map<string, KiroSession> = new Map()

  async createSession(directory: string, title: string, skills?: string[], initialPrompt?: string, personality?: string): Promise<KiroSession> {
    const sessionId = `kiro_${Date.now()}_${Math.random().toString(36).slice(2)}`
    
    logger.info('[Kiro] Creating session', { sessionId, directory, title, skills, initialPrompt, personality })

    // Create agent config in ~/.kiro/agents/ so Kiro CLI recognizes it globally
    const kiroHome = getKiroHome()
    const agentConfigDir = path.join(kiroHome, 'agents')
    const agentConfigPath = path.join(agentConfigDir, `${sessionId}.json`)
    
    try {
      // Create .kiro/agents directory if it doesn't exist
      await fs.mkdir(agentConfigDir, { recursive: true })
      
      // Load base agent template based on personality
      let baseConfig: any = {}
      const templateMap: Record<string, string> = {
        'boss': 'boss-agent.json',
        'Boss': 'boss-agent.json',
        'subagente': 'subagent.json',
        'Subagente': 'subagent.json',
        'custom': 'custom-agent.json',
        'Custom': 'custom-agent.json'
      }
      
      const templateFile = templateMap[personality || 'Custom'] || 'custom-agent.json'
      const templatePath = path.join(AGENTS_DIR, templateFile)
      
      try {
        const templateContent = await fs.readFile(templatePath, 'utf-8')
        baseConfig = JSON.parse(templateContent)
      } catch (error) {
        logger.warn('[Kiro] Failed to load agent template', { templatePath, error })
      }
      
      // Build prompt with skills and initial instructions
      let agentPrompt = baseConfig.prompt || ''
      
      if (initialPrompt) {
        agentPrompt = `${initialPrompt}\n\n${agentPrompt}`
      }

      // Boss agents get delegation capabilities
      const isBoss = (personality || '').toLowerCase() === 'boss'
      const mcpServers = { ...(baseConfig.mcpServers || {}) }

      if (isBoss) {
        const delegatePort = process.env.DELEGATE_MCP_PORT || '5004'
        mcpServers['starfield-delegation'] = {
          type: 'http',
          url: `http://localhost:${delegatePort}/mcp`,
          autoApprove: ['delegate_task', 'list_subagents', 'check_task_status', 'get_task_result']
        }
        agentPrompt += `\n\n## Delegation — CRITICAL INSTRUCTIONS
You are a Boss agent. You have subagents that work for you. You communicate with them ONLY through the starfield-delegation MCP server tools.

RULES:
1. When the user says "tell X to do Y" or "ask X to do Y" or "dile a X que haga Y" — you MUST call the MCP tool delegate_task with the subagent's name and the task.
2. NEVER say you cannot contact someone. You CAN contact your subagents via the delegate_task MCP tool.
3. Do NOT use the built-in use_subagent tool for delegation. ONLY use the starfield-delegation MCP tools.
4. Use list_subagents MCP tool to see who is available.
5. Use check_task_status and get_task_result MCP tools to follow up on delegated tasks.

EXAMPLE:
User: "Dile a Pedro que diga hola"
You should call MCP tool: delegate_task(task_title="Saludar", task_description="Di hola al usuario", subagent_name="Pedro")

Your MCP tools from starfield-delegation:
- delegate_task: Assign work to a subagent by name
- list_subagents: See available subagents and their skills
- check_task_status: Check progress of a delegated task
- get_task_result: Get completed task output`
      }
      
      // Build skills array with absolute paths to SKILL.md files
      const skillPaths = (skills || baseConfig.skills || []).map((skill: string) => 
        path.join(SKILLS_DIR, skill, 'SKILL.md')
      )
      
      // Create agent config
      const agentConfig: Record<string, any> = {
        name: sessionId,
        description: title || baseConfig.description,
        prompt: agentPrompt.trim() || null,
        mcpServers,
        tools: isBoss
          ? ['read', 'glob', 'grep', 'write', 'shell', 'aws', 'web_search', 'web_fetch', 'introspect', 'code', 'delegate', 'report', 'knowledge', 'thinking', 'todo', 'session', '@starfield-delegation']
          : (baseConfig.tools || ['*']),
        toolAliases: baseConfig.toolAliases || {},
        allowedTools: isBoss
          ? ['read', 'glob', 'grep', 'write', 'shell', '@starfield-delegation']
          : (baseConfig.allowedTools || ['*']),
        resources: skillPaths,
        hooks: baseConfig.hooks || {},
        toolsSettings: baseConfig.toolsSettings || {},
        includeMcpJson: baseConfig.includeMcpJson !== false,
        model: baseConfig.model || null
      }
      
      await fs.writeFile(agentConfigPath, JSON.stringify(agentConfig, null, 2))
      
      // Also write mcp.json for boss agents as fallback
      if (isBoss) {
        const mcpSettingsDir = path.join(kiroHome, 'settings')
        await fs.mkdir(mcpSettingsDir, { recursive: true })
        const mcpJsonPath = path.join(mcpSettingsDir, 'mcp.json')
        
        // Read existing mcp.json if it exists, merge
        let existingMcp: any = { mcpServers: {} }
        try {
          const existing = await fs.readFile(mcpJsonPath, 'utf-8')
          existingMcp = JSON.parse(existing)
        } catch {}
        
        existingMcp.mcpServers = existingMcp.mcpServers || {}
        existingMcp.mcpServers['starfield-delegation'] = {
          type: 'http',
          url: `http://localhost:${process.env.DELEGATE_MCP_PORT || '5004'}/mcp`,
          autoApprove: ['delegate_task', 'list_subagents', 'check_task_status', 'get_task_result']
        }
        
        await fs.writeFile(mcpJsonPath, JSON.stringify(existingMcp, null, 2))
        logger.info('[Kiro] Wrote mcp.json for boss agent', { mcpJsonPath })
      }

      logger.info('[Kiro] Created agent config', { agentConfigPath, skillPaths })
    } catch (error) {
      logger.warn('[Kiro] Failed to create agent config', { error })
    }

    const emitter = new EventEmitter()
    
    const session: KiroSession = {
      id: sessionId,
      directory,
      process: null,
      emitter,
      hasMessages: false
    }

    this.sessions.set(sessionId, session)

    return session
  }

  async sendMessage(sessionId: string, message: string, directory?: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    
    if (!session) {
      throw new Error(`Session ${sessionId} not found. Sessions are lost on server restart. Please create a new session.`)
    }

    logger.info('[Kiro] Sending message', { sessionId, message })

    // Start persistent interactive process if not running
    if (!session.process) {
      const args = ['chat', '--agent', session.id, '--trust-all-tools']
      if (session.hasMessages) args.push('--resume')

      const kiro = spawn('kiro-cli', args, {
        cwd: session.directory,
        env: { ...process.env },
        stdio: ['pipe', 'pipe', 'pipe']
      })

      let stdoutBuffer = ''
      let stdoutTimer: NodeJS.Timeout | null = null

      kiro.stdout.on('data', (data) => {
        let text = data.toString()
          .replace(/\x1B\[[0-9;]*[A-Za-z]/g, '')
          .replace(/\x1B\[\?[0-9;]*[A-Za-z]/g, '')
          .replace(/\x1B\][^\x07]*\x07/g, '')
          .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
          .replace(/\r/g, '')
        
        if (!text.trim()) return
        if (/^[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏\s]+$/.test(text)) return
        if (/^[\s>$#%]+$/.test(text.trim())) return

        stdoutBuffer += text

        // Flush after 500ms of no new data
        if (stdoutTimer) clearTimeout(stdoutTimer)
        stdoutTimer = setTimeout(() => {
          const content = stdoutBuffer.trim()
          stdoutBuffer = ''
          if (!content || content.length < 3) return

          const isDelegation = content.includes('(using tool: subagent)') || content.includes('Invoking subagent')
          const isToolUse = content.includes('(using tool:')

          session.emitter.emit('message', {
            type: isDelegation ? 'delegation' : isToolUse ? 'tool' : 'assistant',
            content,
            timestamp: Date.now(),
            metadata: isDelegation ? { delegation: true } : undefined
          })
        }, 500)
      })

      let stderrBuffer = ''
      kiro.stderr.on('data', (data) => {
        const text = data.toString()
        stderrBuffer += text

        // Detect when kiro-cli is waiting for input (prompt ready = response complete)
        // The prompt appears as cursor show sequence after response
        if (stderrBuffer.includes('\x1B[?25h') && !stderrBuffer.includes('(using tool:')) {
          // Flush stdout buffer before emitting idle
          if (stdoutTimer) { clearTimeout(stdoutTimer); stdoutTimer = null }
          if (stdoutBuffer.trim()) {
            session.emitter.emit('message', { type: 'assistant', content: stdoutBuffer.trim(), timestamp: Date.now() })
            stdoutBuffer = ''
          }
          session.emitter.emit('info', { type: 'session.idle' })
          stderrBuffer = ''
          return
        }

        // Clear buffer periodically
        if (stderrBuffer.length > 2000) stderrBuffer = stderrBuffer.slice(-500)

        // Filter noise
        if (text.includes('⠀') || text.includes('Thinking') || text.includes('Did you know') || 
            text.includes('Model:') || text.includes('Time:') || text.match(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/)) {
          return
        }
        logger.info('[Kiro] stderr', { sessionId, text: text.substring(0, 200) })
      })

      kiro.on('close', (code) => {
        logger.info('[Kiro] Process closed', { sessionId, code })
        session.process = null
        session.emitter.emit('info', { type: 'session.idle' })
      })

      session.process = kiro

      // Wait for kiro-cli to initialize before sending first message
      await new Promise(r => setTimeout(r, 2000))
    }

    session.hasMessages = true
    session.emitter.emit('info', { type: 'session.working' })

    // Send message via stdin to the persistent process
    session.process.stdin.write(message + '\n')
  }

  getSession(sessionId: string): KiroSession | undefined {
    return this.sessions.get(sessionId)
  }

  async abortSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session || !session.process) {
      return
    }

    logger.info('[Kiro] Aborting session', { sessionId })
    session.process.kill('SIGTERM')
  }

  async deleteSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (session?.process) {
      session.process.kill('SIGTERM')
    }
    this.sessions.delete(sessionId)
    logger.info('[Kiro] Session deleted', { sessionId })
  }
}

export const kiroManager = new KiroManager()
