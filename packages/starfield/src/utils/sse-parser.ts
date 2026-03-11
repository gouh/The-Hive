export interface TerminalLine {
  id: string
  type: 'command' | 'file_op' | 'search' | 'message' | 'thinking' | 'error' | 'done' | 'permission'
  content: string
  timestamp: number
  agentId?: string
  color?: string
}

interface ParsedSSEEvent {
  type: string
  data: Record<string, unknown>
  timestamp: number
}

function parseEventData(event: MessageEvent): ParsedSSEEvent | null {
  try {
    const data = JSON.parse(event.data)
    return {
      type: data.type || 'message',
      data: data.data || data,
      timestamp: Date.now()
    }
  } catch {
    return null
  }
}

export function parseSSEEvent(event: MessageEvent): TerminalLine | null {
  const parsed = parseEventData(event)
  if (!parsed) return null

  const id = crypto.randomUUID()

  switch (parsed.type) {
    case 'tool_use': {
      const { tool, input } = parsed.data as { tool?: string; input?: Record<string, unknown> }
      
      if (tool === 'bash') {
        const command = (input?.command as string) || 'unknown command'
        return {
          id,
          type: 'command',
          content: `$ ${command}`,
          timestamp: parsed.timestamp,
          color: '#00ff00'
        }
      }
      
      if (tool === 'write_file') {
        const path = (input?.path as string) || 'unknown path'
        return {
          id,
          type: 'file_op',
          content: `✏️ write: ${path}`,
          timestamp: parsed.timestamp,
          color: '#ffff00'
        }
      }
      
      if (tool === 'read_file') {
        const path = (input?.path as string) || 'unknown path'
        return {
          id,
          type: 'file_op',
          content: `📖 read: ${path}`,
          timestamp: parsed.timestamp,
          color: '#00ffff'
        }
      }
      
      if (tool === 'search') {
        const query = (input?.query as string) || 'unknown query'
        return {
          id,
          type: 'search',
          content: `🔍 search: ${query}`,
          timestamp: parsed.timestamp,
          color: '#ff00ff'
        }
      }
      
      if (tool === 'list_dir') {
        const path = (input?.path as string) || 'unknown path'
        return {
          id,
          type: 'file_op',
          content: `📁 ls: ${path}`,
          timestamp: parsed.timestamp,
          color: '#00ffff'
        }
      }
      
      if (tool?.startsWith('git_')) {
        const operation = tool.replace('git_', '')
        return {
          id,
          type: 'command',
          content: `🌿 git: ${operation}`,
          timestamp: parsed.timestamp,
          color: '#ff9900'
        }
      }
      
      break
    }
    
    case 'message': {
      const delta = parsed.data.delta as string | undefined
      if (delta) {
        return {
          id,
          type: 'message',
          content: delta,
          timestamp: parsed.timestamp,
          color: 'cyan'
        }
      }
      break
    }
    
    case 'session': {
      const subType = parsed.data.subtype as string | undefined
      
      if (subType === 'thinking') {
        const text = parsed.data.text as string | undefined
        return {
          id,
          type: 'thinking',
          content: `💭 ${text || 'thinking...'}`,
          timestamp: parsed.timestamp,
          color: '#9999ff'
        }
      }
      
      if (subType === 'idle') {
        const duration = parsed.data.duration as string | number | undefined
        return {
          id,
          type: 'done',
          content: `✅ done [${duration || '0s'}]`,
          timestamp: parsed.timestamp,
          color: '#00ff00'
        }
      }
      
      break
    }
    
    case 'tool_result': {
      const error = parsed.data.error as string | undefined
      if (error) {
        return {
          id,
          type: 'error',
          content: `❌ error: ${error}`,
          timestamp: parsed.timestamp,
          color: '#ff0000'
        }
      }
      break
    }
    
    case 'permission_request': {
      const action = parsed.data.action as string | undefined
      return {
        id,
        type: 'permission',
        content: `⚠️ PERMISO REQUERIDO: ${action || 'unknown action'}`,
        timestamp: parsed.timestamp,
        color: '#ff6600'
      }
    }
  }

  return null
}
