import type { Session, SSEEvent, AgentInfo, Agent } from '@/types'

interface CreateSessionParams {
  title: string
  parentID?: string
  directory: string
  agentId?: string
}

// --- Sessions ---

export async function getSessions(baseURL: string): Promise<Session[]> {
  const response = await fetch(`${baseURL}/global/session`)
  return response.json()
}

export async function createSession(baseURL: string, params: CreateSessionParams): Promise<Session> {
  const response = await fetch(`${baseURL}/global/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  })
  return response.json()
}

export async function abortSession(baseURL: string, sessionId: string): Promise<void> {
  await fetch(`${baseURL}/global/session/${sessionId}/abort`, { method: 'POST' })
}

export async function sendMessage(baseURL: string, sessionId: string, message: string): Promise<void> {
  await fetch(`${baseURL}/global/session/${sessionId}/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message })
  })
}

export async function sendPromptAsync(baseURL: string, sessionId: string, prompt: string): Promise<void> {
  await fetch(`${baseURL}/api/session/${sessionId}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt })
  })
}

// --- Persistent Agents ---

interface BackendAgent {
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

function backendToAgent(b: BackendAgent): Agent {
  return {
    id: b.id,
    name: b.name,
    emoji: b.emoji,
    personality: b.personality,
    character: b.character,
    areaId: b.areaId || '',
    directory: b.directory || '',
    parentId: b.parentId,
    position: { x: b.positionX, z: b.positionZ },
    status: b.status,
    skills: b.skills,
    sessionId: null,
  }
}

export async function fetchAgents(baseURL: string): Promise<Agent[]> {
  const res = await fetch(`${baseURL}/global/agents`)
  const data: BackendAgent[] = await res.json()
  return data.map(backendToAgent)
}

export async function createAgentAPI(baseURL: string, agent: Omit<Agent, 'id' | 'status'>): Promise<Agent> {
  const res = await fetch(`${baseURL}/global/agents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: agent.name,
      emoji: agent.emoji,
      personality: agent.personality,
      character: agent.character,
      areaId: agent.areaId || null,
      directory: agent.directory || null,
      parentId: agent.parentId || null,
      positionX: agent.position?.x || 0,
      positionZ: agent.position?.z || 0,
      skills: agent.skills,
    })
  })
  const data: BackendAgent = await res.json()
  return backendToAgent(data)
}

export async function updateAgentAPI(baseURL: string, id: string, updates: Partial<Agent>): Promise<Agent> {
  const body: Record<string, any> = {}
  if (updates.name !== undefined) body.name = updates.name
  if (updates.emoji !== undefined) body.emoji = updates.emoji
  if (updates.personality !== undefined) body.personality = updates.personality
  if (updates.character !== undefined) body.character = updates.character
  if (updates.areaId !== undefined) body.areaId = updates.areaId || null
  if (updates.directory !== undefined) body.directory = updates.directory || null
  if (updates.parentId !== undefined) body.parentId = updates.parentId || null
  if (updates.position !== undefined) { body.positionX = updates.position.x; body.positionZ = updates.position.z }
  if (updates.skills !== undefined) body.skills = updates.skills

  const res = await fetch(`${baseURL}/global/agents/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  const data: BackendAgent = await res.json()
  return backendToAgent(data)
}

export async function deleteAgentAPI(baseURL: string, id: string): Promise<void> {
  await fetch(`${baseURL}/global/agents/${id}`, { method: 'DELETE' })
}

// --- Orchestration ---

export async function submitOrchestration(baseURL: string, params: {
  title: string
  description?: string
  priority?: number
  subtasks?: Array<{ title: string; description?: string; requiredSkills?: string[]; dependsOn?: number[] }>
}): Promise<{ orchestrationId: string; tasks: any[] }> {
  const res = await fetch(`${baseURL}/global/orchestrate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  })
  return res.json()
}

export async function getOrchestration(baseURL: string, orchestrationId: string): Promise<any> {
  const res = await fetch(`${baseURL}/global/orchestrate/${orchestrationId}`)
  return res.json()
}

// --- Legacy ---

export async function getAgents(baseURL: string): Promise<AgentInfo[]> {
  const response = await fetch(`${baseURL}/api/agents`)
  return response.json()
}

export async function getHealth(baseURL: string): Promise<{ status: 'healthy' | 'unhealthy', version?: string }> {
  const response = await fetch(`${baseURL}/api/health`)
  return response.json()
}

export function subscribeToSSE(
  baseURL: string,
  directory: string,
  onEvent: (event: SSEEvent) => void
): EventSource {
  const url = `${baseURL}/api/event?directory=${encodeURIComponent(directory)}`
  const eventSource = new EventSource(url)

  eventSource.onmessage = (event) => {
    onEvent({ type: 'message', data: event.data, timestamp: Date.now() })
  }

  eventSource.onerror = () => {
    onEvent({ type: 'error', data: 'Connection lost', timestamp: Date.now() })
  }

  return eventSource
}
