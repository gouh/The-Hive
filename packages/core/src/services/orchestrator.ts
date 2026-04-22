import { AgentRegistry, type PersistentAgent } from './agent-registry'
import { TaskQueue, type Task } from './task-queue'
import { AgentService } from './agent-service'
import { eventBus } from '../utils/event-bus'
import { logger } from '../utils/logger'

export class Orchestrator {
  private static instance: Orchestrator
  private registry: AgentRegistry
  private queue: TaskQueue
  private agentService: AgentService
  private processing = false
  private pollInterval: NodeJS.Timeout | null = null

  private constructor() {
    this.registry = AgentRegistry.getInstance()
    this.queue = TaskQueue.getInstance()
    this.agentService = AgentService.getInstance()

    // React to task events
    this.queue.on('enqueued', () => this.tick())
    this.queue.on('completed', (task) => this.onTaskCompleted(task))
    this.queue.on('failed', (task) => this.onTaskFailed(task))
  }

  static getInstance(): Orchestrator {
    if (!Orchestrator.instance) {
      Orchestrator.instance = new Orchestrator()
    }
    return Orchestrator.instance
  }

  start(intervalMs = 5000): void {
    if (this.pollInterval) return
    this.pollInterval = setInterval(() => this.tick(), intervalMs)
    logger.info('[Orchestrator] Started')
  }

  stop(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval)
      this.pollInterval = null
    }
    logger.info('[Orchestrator] Stopped')
  }

  // Submit a high-level task, optionally decompose into subtasks
  async submit(params: {
    title: string
    description?: string
    priority?: number
    createdByAgentId?: string
    subtasks?: Array<{
      title: string
      description?: string
      priority?: number
      requiredSkills?: string[]
      dependsOn?: number[] // indices into subtasks array
    }>
  }): Promise<{ orchestrationId: string; tasks: Task[] }> {
    const orchestrationId = crypto.randomUUID()
    const tasks: Task[] = []

    if (params.subtasks && params.subtasks.length > 0) {
      // Create subtasks with dependency resolution
      for (let i = 0; i < params.subtasks.length; i++) {
        const sub = params.subtasks[i]
        const deps = (sub.dependsOn || []).map(idx => tasks[idx]?.id).filter(Boolean)

        // Auto-assign agent by skills
        const agent = sub.requiredSkills?.length
          ? this.findBestAgent(sub.requiredSkills)
          : null

        const task = this.queue.enqueue({
          title: sub.title,
          description: sub.description,
          priority: sub.priority || params.priority || 5,
          orchestrationId,
          createdByAgentId: params.createdByAgentId,
          assignedAgentId: agent?.id,
          dependencies: deps,
        })
        tasks.push(task)
      }
    } else {
      // Single task
      const task = this.queue.enqueue({
        title: params.title,
        description: params.description,
        priority: params.priority || 5,
        orchestrationId,
        createdByAgentId: params.createdByAgentId,
      })
      tasks.push(task)
    }

    logger.info(`[Orchestrator] Submitted orchestration ${orchestrationId} with ${tasks.length} task(s)`)
    this.tick()
    return { orchestrationId, tasks }
  }

  // Main processing loop
  private async tick(): Promise<void> {
    if (this.processing) return
    this.processing = true

    try {
      const readyTasks = this.queue.getReady(5)

      for (const task of readyTasks) {
        const agent = task.assignedAgentId
          ? this.registry.getAgent(task.assignedAgentId)
          : this.findAvailableAgent(task)

        if (!agent) {
          logger.debug(`[Orchestrator] No available agent for task ${task.id}`)
          continue
        }

        // Assign and execute
        this.queue.assign(task.id, agent.id)
        this.registry.setAgentStatus(agent.id, 'working')
        this.executeTask(task, agent)
      }
    } finally {
      this.processing = false
    }
  }

  private async executeTask(task: Task, agent: PersistentAgent): Promise<void> {
    try {
      this.queue.start(task.id)

      // Build prompt with context from dependencies
      const context = this.queue.buildInputContext(task)

      const prompt = [
        task.description || task.title,
        context ? `\n--- Context from previous tasks ---\n${context}` : '',
      ].filter(Boolean).join('\n')

      // Create session and send message
      const { publicId } = await this.agentService.createSession({
        agentId: agent.id,
        directory: agent.directory || process.cwd(),
        title: task.title,
        skills: agent.skills,
        personality: agent.personality,
        initialPrompt: agent.systemPrompt || undefined,
        provider: 'kiro',
      })

      // Listen for completion via session messages
      this.waitForCompletion(publicId, task.id, agent.id)

      await this.agentService.sendMessage(publicId, prompt)

    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error)
      logger.error(`[Orchestrator] Task ${task.id} execution error:`, error)
      this.queue.fail(task.id, errMsg)
      this.registry.setAgentStatus(agent.id, 'error')
    }
  }

  private waitForCompletion(sessionId: string, taskId: string, agentId: string): void {
    let idleDetected = false
    let retries = 0

    const check = setInterval(() => {
      const status = this.agentService.getSessionStatus(sessionId)

      if (status === 'idle' || status === null) {
        if (!idleDetected) {
          idleDetected = true
          retries = 0
        }
        retries++

        // Try to get output, retry up to 5 times (15s total) waiting for buffers
        const messages = this.agentService.getMessages(sessionId)
        const assistantMsgs = messages.filter(m => m.type === 'assistant')

        if (assistantMsgs.length > 0 || retries >= 5) {
          clearInterval(check)
          let output = 'Task completed (no output)'
          if (assistantMsgs.length > 0) {
            const last = assistantMsgs[assistantMsgs.length - 1]
            try {
              const parsed = JSON.parse(last.content)
              output = parsed.content || last.content
            } catch {
              output = last.content
            }
          }
          this.queue.complete(taskId, output)
          this.registry.setAgentStatus(agentId, 'idle')
          logger.info(`[Orchestrator] Task ${taskId} completed: ${output.substring(0, 100)}`)
        }
      }
    }, 3000)

    // Timeout after 5 minutes
    setTimeout(() => {
      clearInterval(check)
      const task = this.queue.getTask(taskId)
      if (task && task.status === 'running') {
        this.queue.fail(taskId, 'Task timed out')
        this.registry.setAgentStatus(agentId, 'idle')
      }
    }, 5 * 60 * 1000)
  }

  private findAvailableAgent(task: Task): PersistentAgent | null {
    const agents = this.registry.getAllAgents().filter(a => a.status === 'idle')
    if (agents.length === 0) return null

    // If task was created by a boss, prefer its subagents
    if (task.createdByAgentId) {
      const subs = this.registry.getSubAgents(task.createdByAgentId).filter(a => a.status === 'idle')
      if (subs.length > 0) return subs[0]
    }

    return agents[0]
  }

  private findBestAgent(requiredSkills: string[]): PersistentAgent | null {
    const agents = this.registry.getAllAgents()
    let best: PersistentAgent | null = null
    let bestScore = 0

    for (const agent of agents) {
      const score = requiredSkills.filter(s => agent.skills.includes(s)).length
      if (score > bestScore) {
        bestScore = score
        best = agent
      }
    }
    return best
  }

  private onTaskCompleted(task: Task): void {
    if (task.assignedAgentId && task.output) {
      this.registry.addMemory(task.assignedAgentId, 'learning', `Completed "${task.title}" successfully.`, task.id)
    }

    // Emit event for WebSocket broadcast and DelegationMCP
    eventBus.emitEvent('task.completed', {
      taskId: task.id, title: task.title, status: 'completed',
      assignedAgentId: task.assignedAgentId, createdByAgentId: task.createdByAgentId,
      output: task.output
    })

    if (task.orchestrationId && this.queue.isOrchestrationComplete(task.orchestrationId)) {
      eventBus.emitEvent('orchestration.complete', { orchestrationId: task.orchestrationId })
    }

    this.tick()
  }

  private onTaskFailed(task: Task): void {
    if (task.assignedAgentId) {
      this.registry.addMemory(task.assignedAgentId, 'error', `Failed "${task.title}": ${task.error}`, task.id)
    }

    eventBus.emitEvent('task.failed', {
      taskId: task.id, title: task.title, status: 'failed',
      assignedAgentId: task.assignedAgentId, createdByAgentId: task.createdByAgentId,
      error: task.error
    })

    logger.warn(`[Orchestrator] Task ${task.id} failed: ${task.error}`)
  }
}
