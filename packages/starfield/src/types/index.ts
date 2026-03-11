export interface Area {
  id: string
  name: string
  color: string
  folder: string
  polygon: [number, number][]
}

export interface Agent {
  id: string
  sessionId: string | null
  name: string
  areaId: string
  directory: string
  parentId: string | null
  character: string
  emoji: string
  personality: 'boss' | 'subagente' | string
  skills: string[]
  position: { x: number; z: number }
  status: 'idle' | 'working' | 'error'
}

export interface Personality {
  id: 'boss' | 'subagente' | string
  name: string
  systemPrompt: string
  isDefault: boolean
}

export interface CustomPersonality {
  id: string
  name: string
  prompt: string
}

export type PersonalityType = 'boss' | 'subagent' | 'custom'

export interface AgentInfo {
  id: string
  name: string
  description?: string
}

export interface Session {
  id: string
  name: string
  directory: string
  createdAt: string
}

export interface SSEEvent {
  type: string
  data: string
  timestamp: number
}

export interface TerminalLine {
  id: string
  type: 'command' | 'file_op' | 'search' | 'message' | 'thinking' | 'error' | 'done' | 'permission'
  content: string
  timestamp: number
  agentId?: string
  color?: string
}

export interface OpenCodeConfig {
  configPath: string
  models: string[]
  providers: Record<string, unknown>
  sessions: Session[]
}

export interface PersistedState {
  areas: Area[]
  agents: Agent[]
  customPersonalities: CustomPersonality[]
}

export type OpencodeHealth = 'healthy' | 'unhealthy' | 'checking'

export type MobileTab = 'battlefield' | 'terminal' | 'agents'
