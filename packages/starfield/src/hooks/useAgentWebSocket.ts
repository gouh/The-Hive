import { useEffect, useRef, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'
import type { Agent } from '@/types'

interface WSMessage {
  type: 'agent.status' | 'session.message' | 'session.created' | 'session.history'
  agentId?: string
  sessionId?: string
  status?: 'idle' | 'working' | 'error'
  message?: any
  data?: any
}

interface UseAgentWSOptions {
  baseURL: string
  agents: Agent[]
  onAgentStatusChange?: (agentId: string, status: 'idle' | 'working' | 'error', sessionId: string | null) => void
  onSessionMessage?: (agentId: string, sessionId: string, message: any) => void
  onSessionCreated?: (agentId: string, sessionId: string) => void
  onSessionHistory?: (sessionId: string, messages: any[]) => void
}

export function useAgentWebSocket({
  baseURL,
  agents,
  onAgentStatusChange,
  onSessionMessage,
  onSessionCreated,
  onSessionHistory
}: UseAgentWSOptions) {
  const socketRef = useRef<Socket | null>(null)
  const agentIdsRef = useRef<string[]>([])
  const handlersRef = useRef({ onAgentStatusChange, onSessionMessage, onSessionCreated, onSessionHistory })

  // Update handlers ref without triggering reconnection
  useEffect(() => {
    handlersRef.current = { onAgentStatusChange, onSessionMessage, onSessionCreated, onSessionHistory }
  }, [onAgentStatusChange, onSessionMessage, onSessionCreated, onSessionHistory])

  const handleConnect = useCallback(() => {
    console.log('[Socket.IO] Connected')
  }, [])

  const handleMessage = useCallback((msg: WSMessage) => {
    const handlers = handlersRef.current
    switch (msg.type) {
      case 'agent.status':
        if (msg.agentId && msg.status) {
          handlers.onAgentStatusChange?.(msg.agentId, msg.status, msg.sessionId || null)
        }
        break

      case 'session.message':
        if (msg.agentId && msg.sessionId && msg.message) {
          handlers.onSessionMessage?.(msg.agentId, msg.sessionId, msg.message)
        }
        break

      case 'session.created':
        if (msg.agentId && msg.sessionId) {
          handlers.onSessionCreated?.(msg.agentId, msg.sessionId)
        }
        break

      case 'session.history':
        if (msg.sessionId && msg.data) {
          handlers.onSessionHistory?.(msg.sessionId, msg.data)
        }
        break
    }
  }, [])

  const handleDisconnect = useCallback(() => {
    console.log('[Socket.IO] Disconnected')
  }, [])

  const subscribe = useCallback((agentIds: string[]) => {
    socketRef.current?.emit('subscribe', { agentIds })
  }, [])

  const unsubscribe = useCallback((agentIds: string[]) => {
    socketRef.current?.emit('unsubscribe', { agentIds })
  }, [])

  const requestHistory = useCallback((sessionId: string) => {
    socketRef.current?.emit('get_history', { sessionId })
  }, [])

  // Connect once on mount
  useEffect(() => {
    const agentIds = agents.map(a => a.id)
    agentIdsRef.current = agentIds

    const socket = io(baseURL, {
      query: { agents: agentIds.join(',') },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    })
    
    socketRef.current = socket

    socket.on('connect', handleConnect)
    socket.on('message', handleMessage)
    socket.on('disconnect', handleDisconnect)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('message', handleMessage)
      socket.off('disconnect', handleDisconnect)
      socket.disconnect()
      socketRef.current = null
    }
  }, [baseURL]) // Only reconnect if baseURL changes

  // Update subscriptions when agents change
  useEffect(() => {
    const currentIds = agents.map(a => a.id)
    const previousIds = agentIdsRef.current

    const added = currentIds.filter(id => !previousIds.includes(id))
    const removed = previousIds.filter(id => !currentIds.includes(id))

    if (added.length > 0) subscribe(added)
    if (removed.length > 0) unsubscribe(removed)

    agentIdsRef.current = currentIds
  }, [agents, subscribe, unsubscribe])

  return {
    subscribe,
    unsubscribe,
    requestHistory,
    isConnected: socketRef.current?.connected || false
  }
}
