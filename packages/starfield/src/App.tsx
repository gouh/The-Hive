import { useState, useEffect, Suspense, useCallback } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Battlefield } from '@/scenes/Battlefield'
import { TerminalWindow } from '@/components/TerminalWindow'
import { TerminalModal } from '@/components/TerminalModal'
import { FileExplorer } from '@/components/FileExplorer'
import { AreaCreator } from '@/components/AreaCreator'
import { AgentCreator } from '@/components/AgentCreator'
import { AreaProperties } from '@/components/AreaProperties'
import { AgentSidebar } from '@/components/AgentSidebar'
import { BottomBar } from '@/components/BottomBar'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { MobileTabs } from '@/components/MobileTabs'
import { useAreaStore } from '@/stores/areaStore'
import { useAgentStore } from '@/stores/agentStore'
import { loadState, saveState } from '@/utils'
import { useAgentWebSocket } from '@/hooks/useAgentWebSocket'
import type { TerminalLine, MobileTab } from '@/types'

const queryClient = new QueryClient()
const CORE_BACKEND_URL = 'http://localhost:5003'

export function App() {
  const [events, setEvents] = useState<TerminalLine[]>([])
  const [showAreaCreator, setShowAreaCreator] = useState(false)
  const [showAgentCreator, setShowAgentCreator] = useState(false)
  const [showAreaProperties, setShowAreaProperties] = useState(false)
  const [showFileExplorer, setShowFileExplorer] = useState(false)
  const [terminalModalAgentId, setTerminalModalAgentId] = useState<string | null>(null)
  const [backendHealthy, setBackendHealthy] = useState(false)
  const [isChecking, setIsChecking] = useState(true)
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('battlefield')
  const [drawingMode, setDrawingMode] = useState(false)

  const areas = useAreaStore((state) => state.areas)
  const agents = useAgentStore((state) => state.agents)
  const selectedAgentId = useAgentStore((state) => state.selectedAgentId)
  const selectedAreaId = useAreaStore((state) => state.selectedAreaId)
  const setSelectedAgent = useAgentStore((state) => state.setSelectedAgent)
  const setAgentStatus = useAgentStore((state) => state.setAgentStatus)
  const setAgentSession = useAgentStore((state) => state.setAgentSession)

  // WebSocket for real-time agent updates
  useAgentWebSocket({
    baseURL: CORE_BACKEND_URL,
    agents,
    onAgentStatusChange: (agentId, status, sessionId) => {
      setAgentStatus(agentId, status)
      setAgentSession(agentId, sessionId)
    },
    onSessionMessage: (agentId, sessionId, message) => {
      // Add message to events for global terminal
      const event: TerminalLine = {
        id: crypto.randomUUID(),
        type: message.type || 'message',
        content: message.content || JSON.stringify(message),
        timestamp: Date.now(),
        agentId
      }
      setEvents(prev => [...prev, event])
    }
  })

  const checkBackend = useCallback(async () => {
    try {
      const response = await fetch(`${CORE_BACKEND_URL}/global/health`, {
        signal: AbortSignal.timeout(3000)
      })
      if (response.ok) {
        setBackendHealthy(true)
      }
    } catch {
      setBackendHealthy(false)
    } finally {
      setIsChecking(false)
    }
  }, [])

  useEffect(() => {
    checkBackend()
    const interval = setInterval(checkBackend, 10000)
    return () => clearInterval(interval)
  }, [checkBackend])

  useEffect(() => {
    useAreaStore.getState().hydrate()
    useAgentStore.getState().hydrate()
    
    loadState().then((state) => {
      if (state) {
        useAgentStore.getState().loadState(state.agents, state.customPersonalities)
      }
    })
    
    const handleOpenTerminal = (e: Event) => {
      const customEvent = e as CustomEvent<{ agentId: string }>
      setTerminalModalAgentId(customEvent.detail.agentId)
    }
    
    const handleOpenAgentCreator = () => {
      setShowAgentCreator(true)
    }
    
    window.addEventListener('open-agent-terminal', handleOpenTerminal)
    document.addEventListener('open-agent-creator', handleOpenAgentCreator)
    
    return () => {
      window.removeEventListener('open-agent-terminal', handleOpenTerminal)
      document.removeEventListener('open-agent-creator', handleOpenAgentCreator)
    }
  }, [])

  useEffect(() => {
    const state = {
      areas: useAreaStore.getState().areas,
      agents: useAgentStore.getState().agents,
      customPersonalities: useAgentStore.getState().customPersonalities
    }
    saveState(state)
  }, [areas, agents])

  useEffect(() => {
    if (selectedAreaId) {
      setShowAreaProperties(true)
    } else {
      setShowAreaProperties(false)
    }
  }, [selectedAreaId])

  const handleSendMessage = (_agentId: string, _message: string) => {
    console.log('Sending message:', _message)
  }

  const handlePermissionResponse = (_agentId: string, _approved: boolean) => {
    console.log('Permission response:', _approved)
  }

  if (isChecking) {
    return <LoadingSpinner />
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary onReset={() => window.location.reload()}>
        <div className="app-container">
          <header className="header" onClick={(e) => e.stopPropagation()}>
            <div className="header-left">
              <h1 className="header-title">OpenCode Starfield</h1>
              <div className="header-status">
                <span className={`status-dot ${backendHealthy ? 'healthy' : 'unhealthy'}`} />
                <span>{backendHealthy ? 'Backend Conectado' : 'Backend Desconectado'}</span>
              </div>
            </div>
            <span className="header-version">v0.0.1</span>
          </header>

          <div className="main-desktop">
            <div className="battlefield-container">
              <Suspense fallback={<LoadingSpinner />}>
                <Battlefield 
                  drawingMode={drawingMode}
                  onDrawingComplete={() => setDrawingMode(false)}
                />
              </Suspense>
            </div>

            {selectedAgentId && (
              <AgentSidebar onClose={() => setSelectedAgent(null)} />
            )}
          </div>

          <div className="mobile-view">
            {activeMobileTab === 'battlefield' && (
              <Suspense fallback={<LoadingSpinner />}>
                <Battlefield 
                  drawingMode={drawingMode}
                  onDrawingComplete={() => setDrawingMode(false)}
                />
              </Suspense>
            )}
            {activeMobileTab === 'terminal' && (
              <div style={{ height: '100%', overflow: 'auto' }}>
                <TerminalWindow
                  areaAgents={agents}
                  events={events}
                  onSendMessage={handleSendMessage}
                  onPermissionResponse={handlePermissionResponse}
                />
              </div>
            )}
            {activeMobileTab === 'agents' && (
              <div style={{ padding: '16px' }}>
                <h2 style={{ marginBottom: '16px' }}>Agentes</h2>
                {agents.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)' }}>No hay agentes. Crea uno con 🤖</p>
                ) : (
                  <ul style={{ listStyle: 'none', padding: 0 }}>
                    {agents.map((agent) => (
                      <li
                        key={agent.id}
                        style={{
                          padding: '12px',
                          background: 'var(--bg-secondary)',
                          marginBottom: '8px',
                          borderRadius: '4px'
                        }}
                      >
                        <div style={{ fontWeight: 600 }}>{agent.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {agent.personality} • {agent.character}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <MobileTabs
            activeTab={activeMobileTab}
            onTabChange={setActiveMobileTab}
          />

          <BottomBar
            onDrawArea={() => setDrawingMode(true)}
            onCreateAgent={() => setShowAgentCreator(true)}
            onToggleTerminal={() => {
              if (selectedAgentId) {
                setTerminalModalAgentId(selectedAgentId)
              }
            }}
          />

          {showAreaCreator && (
            <AreaCreator onClose={() => setShowAreaCreator(false)} />
          )}

          {showAgentCreator && (
            <AgentCreator onClose={() => setShowAgentCreator(false)} />
          )}

          {showAreaProperties && (
            <AreaProperties onClose={() => {
              setShowAreaProperties(false)
              useAreaStore.getState().setSelectedArea(null)
            }} />
          )}

          {terminalModalAgentId && (
            <TerminalModal
              agentId={terminalModalAgentId}
              onClose={() => setTerminalModalAgentId(null)}
            />
          )}

          {showFileExplorer && (
            <FileExplorer
              rootPath="/workspace"
              onSelectFile={(path) => console.log('Selected:', path)}
              onClose={() => setShowFileExplorer(false)}
            />
          )}
        </div>
      </ErrorBoundary>
    </QueryClientProvider>
  )
}
