import http from 'http'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { z } from 'zod'
import { logger } from '../utils/logger'
import { eventBus } from '../utils/event-bus'
import { TaskQueue } from './task-queue'
import { AgentRegistry } from './agent-registry'

const DELEGATE_PORT = parseInt(process.env.DELEGATE_MCP_PORT || '5004', 10)

export class DelegationMCP {
  private static instance: DelegationMCP
  private server: http.Server | null = null
  private queue: TaskQueue
  private registry: AgentRegistry
  private completedTasks = new Map<string, string>() // taskId → output

  private constructor() {
    this.queue = TaskQueue.getInstance()
    this.registry = AgentRegistry.getInstance()

    // Cache completed task results from EventBus
    eventBus.on('task.completed', (data: any) => {
      this.completedTasks.set(data.taskId, data.output || 'Task completed')
      logger.info(`[DelegationMCP] Task ${data.taskId} completed, cached result`)
    })
    eventBus.on('task.failed', (data: any) => {
      this.completedTasks.set(data.taskId, `FAILED: ${data.error || 'Unknown error'}`)
    })
  }

  static getInstance(): DelegationMCP {
    if (!DelegationMCP.instance) {
      DelegationMCP.instance = new DelegationMCP()
    }
    return DelegationMCP.instance
  }

  start(): void {
    this.server = http.createServer(async (req, res) => {
      // Stateless mode: each request gets its own server+transport (no sessions)
      if (req.method === 'POST' && req.url === '/mcp') {
        try {
          const mcpServer = this.createMcpServer()
          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined, // stateless
          })
          res.on('close', () => {
            transport.close?.()
            mcpServer.close?.()
          })
          await mcpServer.connect(transport)
          await transport.handleRequest(req, res)
        } catch (err) {
          logger.error('[DelegationMCP] Request error:', err)
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Internal error' }))
          }
        }
      } else if (req.method === 'GET' && req.url === '/mcp') {
        // SSE not needed in stateless mode
        res.writeHead(405, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'SSE not supported in stateless mode' }))
      } else if (req.method === 'DELETE' && req.url === '/mcp') {
        res.writeHead(200)
        res.end()
      } else {
        res.writeHead(404)
        res.end()
      }
    })

    this.server.listen(DELEGATE_PORT, () => {
      logger.info(`[DelegationMCP] Ready on http://localhost:${DELEGATE_PORT}/mcp`)
    })
  }

  stop(): void {
    this.server?.close()
  }

  private createMcpServer(): McpServer {
    const server = new McpServer({
      name: 'starfield-delegation',
      version: '1.0.0',
    })

    server.tool(
      'delegate_task',
      'Delegate a task to one of your subagents. Use this when you want a subagent to handle a specific piece of work.',
      {
        task_title: z.string().describe('Short title for the task'),
        task_description: z.string().describe('Detailed description of what the subagent should do'),
        subagent_name: z.string().optional().describe('Name of the subagent to assign (optional, auto-assigns if omitted)'),
        priority: z.number().optional().describe('Priority 1-10 (1=urgent, 10=low). Default: 5'),
        required_skills: z.array(z.string()).optional().describe('Skills needed for this task'),
      },
      async (args) => {
        const bossId = this.findBoss()
        let assignedAgentId: string | undefined

        if (args.subagent_name && bossId) {
          const subs = this.registry.getSubAgents(bossId)
          const match = subs.find(a => a.name.toLowerCase() === args.subagent_name!.toLowerCase())
          assignedAgentId = match?.id
        } else if (args.required_skills?.length) {
          const candidates = bossId ? this.registry.getSubAgents(bossId) : this.registry.getAllAgents()
          let best: any = null, bestScore = 0
          for (const agent of candidates) {
            const score = args.required_skills.filter(s => agent.skills.includes(s)).length
            if (score > bestScore) { bestScore = score; best = agent }
          }
          assignedAgentId = best?.id
        }

        const task = this.queue.enqueue({
          title: args.task_title,
          description: args.task_description,
          priority: args.priority || 5,
          createdByAgentId: bossId || undefined,
          assignedAgentId,
          maxRetries: 2,
        })

        const assignedName = assignedAgentId
          ? this.registry.getAgent(assignedAgentId)?.name || assignedAgentId
          : 'auto-assign (pending)'

        logger.info(`[DelegationMCP] Boss ${bossId} delegated "${args.task_title}" → ${assignedName}`)

        return {
          content: [{
            type: 'text' as const,
            text: `Task delegated successfully.\n- Task ID: ${task.id}\n- Title: ${task.title}\n- Assigned to: ${assignedName}\n- Priority: ${task.priority}\n- Status: ${task.status}`
          }]
        }
      }
    )

    server.tool(
      'list_subagents',
      'List your available subagents and their current status.',
      {},
      async () => {
        const bossId = this.findBoss()
        const agents = bossId ? this.registry.getSubAgents(bossId) : this.registry.getAllAgents()

        if (agents.length === 0) {
          return { content: [{ type: 'text' as const, text: 'No subagents found.' }] }
        }

        const list = agents.map(a =>
          `- ${a.name} (${a.personality}) — Status: ${a.status} — Skills: ${a.skills.join(', ') || 'none'}`
        ).join('\n')

        return { content: [{ type: 'text' as const, text: `Available subagents:\n${list}` }] }
      }
    )

    server.tool(
      'check_task_status',
      'Check the status of a previously delegated task.',
      { task_id: z.string().describe('The task ID returned from delegate_task') },
      async (args) => {
        const task = this.queue.getTask(args.task_id)
        if (!task) return { content: [{ type: 'text' as const, text: `Task ${args.task_id} not found.` }], isError: true }
        return {
          content: [{
            type: 'text' as const,
            text: `Task: ${task.title}\nStatus: ${task.status}\nAssigned to: ${task.assignedAgentId || 'unassigned'}\nPriority: ${task.priority}${task.error ? `\nError: ${task.error}` : ''}`
          }]
        }
      }
    )

    server.tool(
      'get_task_result',
      'Get the output/result of a completed task. If not completed yet, returns current status.',
      { task_id: z.string().describe('The task ID to get results for') },
      async (args) => {
        // Check cache first (EventBus delivers results faster than DB polling)
        const cached = this.completedTasks.get(args.task_id)
        if (cached) {
          const task = this.queue.getTask(args.task_id)
          return { content: [{ type: 'text' as const, text: `Result of "${task?.title || 'task'}":\n\n${cached}` }] }
        }
        const task = this.queue.getTask(args.task_id)
        if (!task) return { content: [{ type: 'text' as const, text: `Task ${args.task_id} not found.` }], isError: true }
        if (task.status !== 'completed') {
          return { content: [{ type: 'text' as const, text: `Task not completed yet. Status: ${task.status}` }] }
        }
        return { content: [{ type: 'text' as const, text: `Result of "${task.title}":\n\n${task.output || '(no output)'}` }] }
      }
    )

    server.tool(
      'wait_for_task',
      'Wait for a delegated task to complete and return the result. Blocks until the task finishes (max 60 seconds). Use this instead of polling check_task_status repeatedly.',
      {
        task_id: z.string().describe('The task ID to wait for'),
        timeout_seconds: z.number().optional().describe('Max seconds to wait. Default: 60')
      },
      async (args) => {
        const timeout = (args.timeout_seconds || 60) * 1000

        // Already completed?
        const cached = this.completedTasks.get(args.task_id)
        if (cached) {
          const task = this.queue.getTask(args.task_id)
          return { content: [{ type: 'text' as const, text: `Result of "${task?.title || 'task'}":\n\n${cached}` }] }
        }

        const task = this.queue.getTask(args.task_id)
        if (!task) return { content: [{ type: 'text' as const, text: `Task ${args.task_id} not found.` }], isError: true }
        if (task.status === 'completed') {
          return { content: [{ type: 'text' as const, text: `Result of "${task.title}":\n\n${task.output || '(no output)'}` }] }
        }
        if (task.status === 'failed') {
          return { content: [{ type: 'text' as const, text: `Task failed: ${task.error}` }], isError: true }
        }

        // Wait for EventBus notification
        return new Promise((resolve) => {
          const timer = setTimeout(() => {
            cleanup()
            const t = this.queue.getTask(args.task_id)
            resolve({ content: [{ type: 'text' as const, text: `Task still running after ${args.timeout_seconds || 60}s. Status: ${t?.status || 'unknown'}` }] })
          }, timeout)

          const onComplete = (data: any) => {
            if (data.taskId === args.task_id) {
              cleanup()
              resolve({ content: [{ type: 'text' as const, text: `Result of "${data.title}":\n\n${data.output || '(no output)'}` }] })
            }
          }
          const onFailed = (data: any) => {
            if (data.taskId === args.task_id) {
              cleanup()
              resolve({ content: [{ type: 'text' as const, text: `Task failed: ${data.error}` }], isError: true })
            }
          }

          const cleanup = () => {
            clearTimeout(timer)
            eventBus.off('task.completed', onComplete)
            eventBus.off('task.failed', onFailed)
          }

          eventBus.on('task.completed', onComplete)
          eventBus.on('task.failed', onFailed)
        })
      }
    )

    return server
  }

  private findBoss(): string | null {
    const all = this.registry.getAllAgents()
    const boss = all.find(a => a.personality === 'boss')
    return boss?.id || null
  }
}
