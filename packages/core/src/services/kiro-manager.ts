import { spawn } from 'child_process'
import { EventEmitter } from 'events'
import { logger } from '../utils/logger'
import path from 'path'
import fs from 'fs/promises'
import { fileURLToPath } from 'url'

interface KiroSession {
  id: string
  directory: string
  process: any
  emitter: EventEmitter
}

// Get project root (where configs/ is located)
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PROJECT_ROOT = path.resolve(__dirname, '../../..')
const SKILLS_DIR = path.join(PROJECT_ROOT, 'configs/kiro/skills')
const AGENTS_DIR = path.join(PROJECT_ROOT, 'configs/kiro/agents')

export class KiroManager {
  private sessions: Map<string, KiroSession> = new Map()

  async createSession(directory: string, title: string, skills?: string[], initialPrompt?: string, personality?: string): Promise<{ id: string; directory: string }> {
    const sessionId = `kiro_${Date.now()}_${Math.random().toString(36).slice(2)}`
    
    logger.info('[Kiro] Creating session', { sessionId, directory, title, skills, initialPrompt, personality })

    // Create agent config with auto-approved tools in the project directory
    const agentConfigDir = `${directory}/.kiro/agents`
    const agentConfigPath = `${agentConfigDir}/${sessionId}.json`
    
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
      
      // Build skills array with absolute paths to SKILL.md files
      const skillPaths = (skills || baseConfig.skills || []).map((skill: string) => 
        path.join(SKILLS_DIR, skill, 'SKILL.md')
      )
      
      // Create agent config
      const agentConfig = {
        name: sessionId,
        description: title || baseConfig.description,
        prompt: agentPrompt.trim() || null,
        mcpServers: baseConfig.mcpServers || {},
        tools: baseConfig.tools || ['*'],
        toolAliases: baseConfig.toolAliases || {},
        allowedTools: baseConfig.allowedTools || ['*'],
        resources: skillPaths,
        hooks: baseConfig.hooks || {},
        toolsSettings: baseConfig.toolsSettings || {},
        includeMcpJson: baseConfig.includeMcpJson !== false,
        model: baseConfig.model || null
      }
      
      await fs.writeFile(agentConfigPath, JSON.stringify(agentConfig, null, 2))
      
      logger.info('[Kiro] Created agent config', { agentConfigPath, skillPaths })
    } catch (error) {
      logger.warn('[Kiro] Failed to create agent config', { error })
    }

    const emitter = new EventEmitter()
    
    const session: KiroSession = {
      id: sessionId,
      directory,
      process: null,
      emitter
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

    // If no process exists, start interactive session with agent
    if (!session.process) {
      const kiro = spawn('kiro-cli', ['chat', '--agent', session.id], {
        cwd: session.directory,
        env: { 
          ...process.env,
          KIRO_AUTO_APPROVE: 'true'  // Auto-approve tool usage
        },
        stdio: ['pipe', 'pipe', 'pipe']
      })

      kiro.stdout.on('data', (data) => {
        let text = data.toString()
          .replace(/\x1B\[[0-9;]*m/g, '')  // Strip ANSI color codes
          .replace(/\x1B\[K/g, '')          // Strip clear line codes
          .replace(/\x1B\[\?25[hl]/g, '')   // Strip cursor show/hide
        
        logger.info('[Kiro] stdout', { sessionId, text })
        session.emitter.emit('message', {
          type: 'assistant',
          content: text,
          timestamp: Date.now()
        })
      })

      let stderrBuffer = ''
      let approvalSent = false
      
      kiro.stderr.on('data', (data) => {
        const text = data.toString()
        stderrBuffer += text
        
        // Log full buffer for debugging
        if (stderrBuffer.length > 50) {
          logger.info('[Kiro] stderr buffer', { sessionId, buffer: stderrBuffer.substring(0, 300) })
        }
        
        // Auto-approve tool usage - detect the actual prompt text
        if (!approvalSent && (
            stderrBuffer.includes('Allow this action?') || 
            stderrBuffer.includes('[y/n/t]') ||
            stderrBuffer.includes('Use \'t\' to trust') ||
            (stderrBuffer.includes('\n\x1B[?25h') && stderrBuffer.includes('(using tool:')))) {
          logger.info('[Kiro] Auto-approving tool usage', { sessionId })
          approvalSent = true
          kiro.stdin.write('t\n')
          setTimeout(() => { approvalSent = false }, 2000) // Reset after 2s
          stderrBuffer = ''
          return
        }
        
        // Clear buffer if it gets too long
        if (stderrBuffer.length > 1000) {
          stderrBuffer = stderrBuffer.slice(-500)
        }
        
        if (text.includes('⠀') || text.includes('Thinking') || text.includes('Did you know') || 
            text.includes('Model:') || text.includes('Time:') || text.match(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/)) {
          return
        }
        logger.info('[Kiro] stderr', { sessionId, text: text.substring(0, 200) })
      })

      kiro.on('close', (code) => {
        logger.info('[Kiro] Process closed', { sessionId, code })
        session.process = null
        session.emitter.emit('complete', { code })
      })

      session.process = kiro
    }

    // Send message to interactive session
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
