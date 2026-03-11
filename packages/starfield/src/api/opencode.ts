import type { Session, SSEEvent, AgentInfo } from '@/types'

interface CreateSessionParams {
  title: string
  parentID?: string
  directory: string
  agentId?: string
}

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
  await fetch(`${baseURL}/global/session/${sessionId}/abort`, {
    method: 'POST'
  })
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
    onEvent({
      type: 'message',
      data: event.data,
      timestamp: Date.now()
    })
  }

  eventSource.onerror = () => {
    onEvent({
      type: 'error',
      data: 'Connection lost',
      timestamp: Date.now()
    })
  }

  return eventSource
}
