import { useState } from 'react'
import { useAgentStore } from '@/stores/agentStore'
import { useAreaStore } from '@/stores/areaStore'
import { MapPin, Bot, Terminal, Edit, Target, Trash2 } from 'lucide-react'

interface BottomBarProps {
  onDrawArea: () => void
  onCreateAgent: () => void
  onToggleTerminal: () => void
  onEditAgent?: (agentId: string) => void
  onEditArea?: (areaId: string) => void
}

export function BottomBar({ onDrawArea, onCreateAgent, onToggleTerminal, onEditAgent, onEditArea }: BottomBarProps) {
  const agents = useAgentStore((state) => state.agents)
  const deleteAgent = useAgentStore((state) => state.deleteAgent)
  const selectedAgentId = useAgentStore((state) => state.selectedAgentId)
  const setSelectedAgent = useAgentStore((state) => state.setSelectedAgent)
  
  const areas = useAreaStore((state) => state.areas)
  const deleteArea = useAreaStore((state) => state.deleteArea)
  const setSelectedArea = useAreaStore((state) => state.setSelectedArea)

  const [contextMenu, setContextMenu] = useState<{ type: 'agent' | 'area', id: string, x: number, y: number } | null>(null)

  // Agrupar agentes por área
  const agentsByArea = agents.reduce((acc, agent) => {
    const key = agent.areaId || 'unassigned'
    if (!acc[key]) acc[key] = []
    acc[key].push(agent)
    return acc
  }, {} as Record<string, typeof agents>)

  // Agregar áreas sin agentes
  areas.forEach(area => {
    if (!agentsByArea[area.id]) {
      agentsByArea[area.id] = []
    }
  })

  const handleContextMenu = (e: React.MouseEvent, type: 'agent' | 'area', id: string) => {
    e.preventDefault()
    e.stopPropagation()
    // Ajustar posición para que no se salga de la pantalla
    const menuHeight = 120
    const y = e.clientY - menuHeight < 0 ? e.clientY : e.clientY - menuHeight
    setContextMenu({ type, id, x: e.clientX, y })
  }

  const handleDeleteAgent = (id: string) => {
    if (confirm('¿Eliminar este agente?')) {
      deleteAgent(id)
      setContextMenu(null)
    }
  }

  const handleDeleteArea = (id: string) => {
    const agentsInArea = agents.filter(a => a.areaId === id)
    if (agentsInArea.length > 0) {
      if (!confirm(`Esta área tiene ${agentsInArea.length} agente(s). ¿Eliminar área y agentes?`)) return
      agentsInArea.forEach(a => deleteAgent(a.id))
    }
    deleteArea(id)
    setContextMenu(null)
  }

  return (
    <>
      <div className="bottom-bar" onClick={() => setContextMenu(null)}>
        {/* Left: Actions */}
        <div className="bottom-bar-actions">
          <button className="action-btn" onClick={onDrawArea} title="Dibujar Área (1)">
            <span className="btn-key">1</span>
            <MapPin size={18} className="btn-icon" />
          </button>
          <button className="action-btn" onClick={onCreateAgent} title="Crear Agente (2)">
            <span className="btn-key">2</span>
            <Bot size={18} className="btn-icon" />
          </button>
          <button className="action-btn" onClick={onToggleTerminal} title="Terminal (3)">
            <span className="btn-key">3</span>
            <Terminal size={18} className="btn-icon" />
          </button>
        </div>

        {/* Center: Taskbar */}
        <div className="taskbar">
          {areas.length === 0 && agents.length === 0 ? (
            <div className="taskbar-empty">Sin áreas ni agentes</div>
          ) : (
            Object.entries(agentsByArea).map(([areaId, areaAgents]) => {
              const area = areas.find(a => a.id === areaId)
              if (!area && areaId === 'unassigned' && areaAgents.length === 0) return null
              
              return (
                <div 
                  key={areaId}
                  className="taskbar-group"
                  style={{ borderColor: area?.color || '#666' }}
                  onContextMenu={(e) => area && handleContextMenu(e, 'area', areaId)}
                  onClick={() => area && setSelectedArea(areaId)}
                >
                  {area && (
                    <div className="group-header" title={area.name}>
                      <span className="group-name">{area.name}</span>
                      <span className="group-count">{areaAgents.length}</span>
                    </div>
                  )}
                  {areaAgents.length > 0 && (
                    <div className="group-agents">
                      {areaAgents.map(agent => (
                        <button
                          key={agent.id}
                          className={`agent-btn ${selectedAgentId === agent.id ? 'selected' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedAgent(agent.id)
                          }}
                          onContextMenu={(e) => handleContextMenu(e, 'agent', agent.id)}
                          title={agent.name}
                        >
                          <span className="agent-emoji">{agent.emoji || '🤖'}</span>
                          <span className={`agent-status status-${agent.status}`}>●</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Right: Info */}
        <div className="bottom-bar-info">
          <span className="info-text">{agents.length}/30</span>
        </div>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div 
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === 'agent' ? (
            <>
              <button onClick={() => {
                onEditAgent?.(contextMenu.id)
                setContextMenu(null)
              }}>
                <Edit size={14} /> Editar
              </button>
              <button onClick={() => {
                setSelectedAgent(contextMenu.id)
                setContextMenu(null)
              }}>
                <Target size={14} /> Seleccionar
              </button>
              <button onClick={() => handleDeleteAgent(contextMenu.id)}>
                <Trash2 size={14} /> Eliminar
              </button>
            </>
          ) : (
            <>
              <button onClick={() => {
                onEditArea?.(contextMenu.id)
                setContextMenu(null)
              }}>
                <Edit size={14} /> Editar Área
              </button>
              <button onClick={() => {
                setSelectedArea(contextMenu.id)
                setContextMenu(null)
              }}>
                <Target size={14} /> Seleccionar Área
              </button>
              <button onClick={() => handleDeleteArea(contextMenu.id)}>
                <Trash2 size={14} /> Eliminar Área
              </button>
            </>
          )}
        </div>
      )}
    </>
  )
}
