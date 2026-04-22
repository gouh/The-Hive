import { EventEmitter } from 'events'
import { logger } from './logger'

class EventBus extends EventEmitter {
  private static instance: EventBus

  static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus()
      EventBus.instance.setMaxListeners(50)
    }
    return EventBus.instance
  }

  emitEvent(event: string, data: any): void {
    logger.debug(`[EventBus] ${event}`, data)
    this.emit(event, data)
  }
}

export const eventBus = EventBus.getInstance()

// Event types
export interface TaskEvent {
  taskId: string
  title: string
  status: string
  assignedAgentId?: string
  createdByAgentId?: string
  output?: string
  error?: string
}

export interface AgentEvent {
  agentId: string
  status: 'idle' | 'working' | 'error'
  sessionId?: string
}
