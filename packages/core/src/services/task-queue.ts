import type Database from 'better-sqlite3'
import { logger } from '../utils/logger'

export interface Task {
  id: string
  parentTaskId: string | null
  orchestrationId: string | null
  assignedAgentId: string | null
  createdByAgentId: string | null
  title: string
  description: string | null
  priority: number
  status: 'pending' | 'assigned' | 'running' | 'completed' | 'failed' | 'cancelled'
  dependencies: string[]
  inputContext: string | null
  output: string | null
  error: string | null
  retryCount: number
  maxRetries: number
  createdAt: number
  startedAt: number | null
  completedAt: number | null
}

export class TaskQueue {
  private static instance: TaskQueue
  private db: Database.Database
  private listeners = new Map<string, Set<(task: Task) => void>>()

  private constructor(db: Database.Database) {
    this.db = db
  }

  static initialize(db: Database.Database): TaskQueue {
    if (!TaskQueue.instance) {
      TaskQueue.instance = new TaskQueue(db)
    }
    return TaskQueue.instance
  }

  static getInstance(): TaskQueue {
    if (!TaskQueue.instance) throw new Error('TaskQueue not initialized')
    return TaskQueue.instance
  }

  enqueue(params: {
    title: string
    description?: string
    priority?: number
    parentTaskId?: string
    orchestrationId?: string
    assignedAgentId?: string
    createdByAgentId?: string
    dependencies?: string[]
    inputContext?: string
    maxRetries?: number
  }): Task {
    const id = crypto.randomUUID()
    const now = Date.now()
    const orchestrationId = params.orchestrationId || crypto.randomUUID()

    this.db.prepare(`
      INSERT INTO tasks (id, parent_task_id, orchestration_id, assigned_agent_id, created_by_agent_id, title, description, priority, status, dependencies, input_context, retry_count, max_retries, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, 0, ?, ?)
    `).run(
      id, params.parentTaskId || null, orchestrationId,
      params.assignedAgentId || null, params.createdByAgentId || null,
      params.title, params.description || null, params.priority || 5,
      JSON.stringify(params.dependencies || []), params.inputContext || null,
      params.maxRetries || 3, now
    )

    const task = this.getTask(id)!
    logger.info(`[TaskQueue] Enqueued: ${id} "${params.title}" (priority: ${params.priority || 5})`)
    this.emit('enqueued', task)
    return task
  }

  getTask(id: string): Task | null {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as any
    return row ? this.mapRow(row) : null
  }

  // Get next ready tasks (no unmet dependencies, ordered by priority)
  getReady(limit = 10): Task[] {
    const pending = this.db.prepare(`
      SELECT * FROM tasks WHERE status = 'pending' ORDER BY priority ASC, created_at ASC
    `).all() as any[]

    const ready: Task[] = []
    for (const row of pending) {
      const task = this.mapRow(row)
      if (this.areDependenciesMet(task)) {
        ready.push(task)
        if (ready.length >= limit) break
      }
    }
    return ready
  }

  assign(taskId: string, agentId: string): Task | null {
    this.db.prepare(`
      UPDATE tasks SET status = 'assigned', assigned_agent_id = ?, started_at = ? WHERE id = ? AND status = 'pending'
    `).run(agentId, Date.now(), taskId)

    const task = this.getTask(taskId)
    if (task) this.emit('assigned', task)
    return task
  }

  start(taskId: string): Task | null {
    this.db.prepare(`
      UPDATE tasks SET status = 'running', started_at = COALESCE(started_at, ?) WHERE id = ? AND status IN ('pending', 'assigned')
    `).run(Date.now(), taskId)

    const task = this.getTask(taskId)
    if (task) this.emit('started', task)
    return task
  }

  complete(taskId: string, output: string): Task | null {
    this.db.prepare(`
      UPDATE tasks SET status = 'completed', output = ?, completed_at = ? WHERE id = ?
    `).run(output, Date.now(), taskId)

    const task = this.getTask(taskId)
    if (task) {
      logger.info(`[TaskQueue] Completed: ${taskId}`)
      this.emit('completed', task)
    }
    return task
  }

  fail(taskId: string, error: string): Task | null {
    const task = this.getTask(taskId)
    if (!task) return null

    if (task.retryCount < task.maxRetries) {
      // Retry: back to pending with incremented count
      this.db.prepare(`
        UPDATE tasks SET status = 'pending', error = ?, retry_count = retry_count + 1, assigned_agent_id = NULL WHERE id = ?
      `).run(error, taskId)
      logger.info(`[TaskQueue] Retrying: ${taskId} (attempt ${task.retryCount + 1}/${task.maxRetries})`)
      const updated = this.getTask(taskId)
      if (updated) this.emit('retry', updated)
      return updated
    }

    // Max retries exceeded
    this.db.prepare(`
      UPDATE tasks SET status = 'failed', error = ?, completed_at = ? WHERE id = ?
    `).run(error, Date.now(), taskId)
    logger.info(`[TaskQueue] Failed permanently: ${taskId}`)
    const failed = this.getTask(taskId)
    if (failed) this.emit('failed', failed)
    return failed
  }

  cancel(taskId: string): void {
    this.db.prepare(`UPDATE tasks SET status = 'cancelled', completed_at = ? WHERE id = ? AND status IN ('pending', 'assigned')`).run(Date.now(), taskId)
  }

  // Get all tasks for an orchestration
  getByOrchestration(orchestrationId: string): Task[] {
    const rows = this.db.prepare('SELECT * FROM tasks WHERE orchestration_id = ? ORDER BY created_at ASC').all(orchestrationId) as any[]
    return rows.map(r => this.mapRow(r))
  }

  getByAgent(agentId: string, status?: string): Task[] {
    let sql = 'SELECT * FROM tasks WHERE assigned_agent_id = ?'
    const params: any[] = [agentId]
    if (status) { sql += ' AND status = ?'; params.push(status) }
    sql += ' ORDER BY priority ASC, created_at ASC'
    return (this.db.prepare(sql).all(...params) as any[]).map(r => this.mapRow(r))
  }

  getSubtasks(parentTaskId: string): Task[] {
    const rows = this.db.prepare('SELECT * FROM tasks WHERE parent_task_id = ? ORDER BY priority ASC, created_at ASC').all(parentTaskId) as any[]
    return rows.map(r => this.mapRow(r))
  }

  // Check if all tasks in an orchestration are done
  isOrchestrationComplete(orchestrationId: string): boolean {
    const row = this.db.prepare(`
      SELECT COUNT(*) as total, SUM(CASE WHEN status IN ('completed', 'failed', 'cancelled') THEN 1 ELSE 0 END) as done
      FROM tasks WHERE orchestration_id = ?
    `).get(orchestrationId) as { total: number; done: number }
    return row.total > 0 && row.total === row.done
  }

  // Event system
  on(event: string, callback: (task: Task) => void): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event)!.add(callback)
    return () => this.listeners.get(event)?.delete(callback)
  }

  private emit(event: string, task: Task): void {
    this.listeners.get(event)?.forEach(cb => {
      try { cb(task) } catch (e) { logger.error(`[TaskQueue] Listener error on ${event}:`, e) }
    })
  }

  private areDependenciesMet(task: Task): boolean {
    if (task.dependencies.length === 0) return true
    for (const depId of task.dependencies) {
      const dep = this.getTask(depId)
      if (!dep || dep.status !== 'completed') return false
    }
    return true
  }

  // Build input context from completed dependencies
  buildInputContext(task: Task): string | null {
    if (task.dependencies.length === 0) return task.inputContext || null

    const parts: string[] = []
    if (task.inputContext) parts.push(task.inputContext)

    for (const depId of task.dependencies) {
      const dep = this.getTask(depId)
      if (dep?.output) {
        parts.push(`--- Output from "${dep.title}" ---\n${dep.output}`)
      }
    }
    return parts.length > 0 ? parts.join('\n\n') : null
  }

  getAllTasks(limit = 100): Task[] {
    const rows = this.db.prepare('SELECT * FROM tasks ORDER BY created_at DESC LIMIT ?').all(limit) as any[]
    return rows.map(r => this.mapRow(r))
  }
  private mapRow(row: any): Task {
    return {
      id: row.id,
      parentTaskId: row.parent_task_id,
      orchestrationId: row.orchestration_id,
      assignedAgentId: row.assigned_agent_id,
      createdByAgentId: row.created_by_agent_id,
      title: row.title,
      description: row.description,
      priority: row.priority,
      status: row.status,
      dependencies: row.dependencies ? JSON.parse(row.dependencies) : [],
      inputContext: row.input_context,
      output: row.output,
      error: row.error,
      retryCount: row.retry_count,
      maxRetries: row.max_retries,
      createdAt: row.created_at,
      startedAt: row.started_at,
      completedAt: row.completed_at,
    }
  }
}
