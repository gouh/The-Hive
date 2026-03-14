import { useState, Suspense } from 'react'
import { useAgentStore } from '@/stores/agentStore'
import { CharacterPreview } from './CharacterPreview'
import { PersonalitySelector } from './PersonalitySelector'
import { CharacterSelector } from './CharacterSelector'

interface AgentSidebarProps {
  onClose: () => void
}

export function AgentSidebar({ onClose }: AgentSidebarProps) {
  const selectedAgentId = useAgentStore((state) => state.selectedAgentId)
  const agents = useAgentStore((state) => state.agents)
  const updateAgent = useAgentStore((state) => state.updateAgent)
  const deleteAgent = useAgentStore((state) => state.deleteAgent)
  
  const agent = agents.find(a => a.id === selectedAgentId)
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(agent?.name || '')
  const [showCharSelector, setShowCharSelector] = useState(false)

  if (!agent) return null

  const handleSave = () => {
    if (editName.trim()) {
      updateAgent(agent.id, { name: editName.trim() })
      setIsEditing(false)
    }
  }

  const handleDelete = () => {
    if (confirm(`¿Eliminar agente ${agent.name}?`)) {
      deleteAgent(agent.id)
      onClose()
    }
  }

  return (
    <div className="agent-sidebar" onPointerDown={(e) => e.stopPropagation()}>
      <div className="agent-sidebar-header">
        <h3>{agent.name}</h3>
        <button className="close-btn" onClick={onClose}>✕</button>
      </div>

      <div className="agent-sidebar-content">
        {/* Character Preview */}
        <div className="agent-preview-section">
          <div style={{ width: 200, height: 200 }}>
            {agent.character ? (
              <Suspense fallback={<div style={{ fontSize: 48 }}>🤖</div>}>
                <CharacterPreview
                  characterFile={agent.character}
                  scale={1.0}
                />
              </Suspense>
            ) : (
              <div style={{ fontSize: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>🤖</div>
            )}
          </div>
          <button 
            className="change-char-btn"
            onClick={() => setShowCharSelector(true)}
          >
            Cambiar Character
          </button>
        </div>

        {/* Agent Info */}
        <div className="agent-info-section">
          <div className="info-row">
            <label>Nombre</label>
            {isEditing ? (
              <div className="edit-name">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                  autoFocus
                />
                <button onClick={handleSave}>✓</button>
                <button onClick={() => setIsEditing(false)}>✕</button>
              </div>
            ) : (
              <div className="name-display">
                <span>{agent.name}</span>
                <button onClick={() => {
                  setEditName(agent.name)
                  setIsEditing(true)
                }}>✏️</button>
              </div>
            )}
          </div>

          <div className="info-row">
            <label>Personalidad</label>
            <PersonalitySelector
              value={agent.personality}
              onChange={(p) => updateAgent(agent.id, { personality: p })}
            />
          </div>

          <div className="info-row">
            <label>Character</label>
            <span className="value">{agent.character}</span>
          </div>

          <div className="info-row">
            <label>Estado</label>
            <span className={`status-badge status-${agent.status}`}>
              {agent.status}
            </span>
          </div>

          {agent.areaId && (
            <div className="info-row">
              <label>Área</label>
              <span className="value">{agent.areaId}</span>
            </div>
          )}
        </div>

        {/* Skills */}
        <div className="agent-skills-section">
          <h4>Skills</h4>
          <div className="skills-grid">
            {agent.skills.map((skill) => (
              <div key={skill} className="skill-badge">
                {skill}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="agent-actions">
          <button className="action-btn primary" onClick={() => {
            window.dispatchEvent(new CustomEvent('open-agent-terminal', { detail: { agentId: agent.id } }))
          }}>
            💬 Abrir Terminal
          </button>
          <button className="action-btn danger" onClick={handleDelete}>
            🗑️ Eliminar
          </button>
        </div>
      </div>

      {showCharSelector && (
        <div className="modal-overlay" onClick={() => setShowCharSelector(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <CharacterSelector
              onSelectCharacter={(char) => {
                updateAgent(agent.id, { character: char })
                setShowCharSelector(false)
              }}
              selectedCharacter={agent.character}
            />
          </div>
        </div>
      )}
    </div>
  )
}
