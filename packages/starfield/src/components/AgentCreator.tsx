import { useState, useEffect } from 'react'
import { useAgentStore } from '@/stores/agentStore'
import { useAreaStore } from '@/stores/areaStore'
import { usePersonalityStore } from '@/stores/personalityStore'
import { CharacterSelector } from './CharacterSelector'
import { DirectoryInput } from './DirectoryInput'

interface AgentCreatorProps {
  onClose: () => void
}

const SKILLS = [
  { id: 'code_reviewer', name: 'Code Reviewer' },
  { id: 'test_writer', name: 'Test Writer' },
  { id: 'architect', name: 'Architect' },
  { id: 'debugger', name: 'Debugger' },
  { id: 'documenter', name: 'Documenter' },
  { id: 'refactorer', name: 'Refactorer' },
  { id: 'security_scanner', name: 'Security Scanner' },
  { id: 'performance_optimizer', name: 'Performance Optimizer' },
  { id: 'git_manager', name: 'Git Manager' },
  { id: 'api_designer', name: 'API Designer' },
  { id: 'db_optimizer', name: 'DB Optimizer' },
  { id: 'devops', name: 'DevOps' },
  { id: 'frontend_specialist', name: 'Frontend Specialist' },
  { id: 'backend_specialist', name: 'Backend Specialist' },
  { id: 'data_analyst', name: 'Data Analyst' }
]

const PERSONALITIES = [
  { id: 'boss', name: 'Boss' },
  { id: 'subagente', name: 'Subagente' }
]

export function AgentCreator({ onClose }: AgentCreatorProps) {
  const createAgent = useAgentStore((state) => state.createAgent)
  const areas = useAreaStore((state) => state.areas)
  const agents = useAgentStore((state) => state.agents)
  const customPersonalities = usePersonalityStore((state) => state.customPersonalities)
  
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('🤖')
  const [personality, setPersonality] = useState<'boss' | 'subagente' | string>('subagente')
  const [skills, setSkills] = useState<string[]>([])
  const [character, setCharacter] = useState('character_11')
  const [areaId, setAreaId] = useState('')
  const [customDirectory, setCustomDirectory] = useState('')
  const [positionX, setPositionX] = useState(0)
  const [positionZ, setPositionZ] = useState(0)

  const selectedArea = areas.find(a => a.id === areaId)
  const bossAgents = agents.filter((a) => a.areaId === areaId && a.personality === 'boss')
  const [parentId, setParentId] = useState<string | null>(null)

  // Auto-set directory from area or use custom
  const directory = areaId ? (selectedArea?.folder || 'default') : customDirectory

  const toggleSkill = (skillId: string) => {
    setSkills(prev => 
      prev.includes(skillId) 
        ? prev.filter(s => s !== skillId)
        : [...prev, skillId]
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    if (!areaId && !customDirectory.trim()) return

    createAgent({
      name: name.trim(),
      emoji,
      personality,
      skills,
      character,
      areaId: areaId || null,
      directory: directory || 'default',
      parentId,
      position: { x: positionX, z: positionZ },
      sessionId: null
    })
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-wide" onClick={(e) => e.stopPropagation()}>
        <h2>Crear Agente</h2>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Character</label>
            <CharacterSelector
              onSelectCharacter={setCharacter}
              selectedCharacter={character}
              selectedAreaId={areaId}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Nombre</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alpha Builder"
                required
              />
            </div>

            <div className="form-group">
              <label>Emoji</label>
              <input
                type="text"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                placeholder="🤖"
                maxLength={2}
                style={{ fontSize: '24px', textAlign: 'center' }}
              />
              <small style={{ color: '#00ff00', fontSize: '10px', display: 'block', marginTop: '4px' }}>
                Aparecerá en el taskbar
              </small>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Área (opcional)</label>
              <select
                value={areaId}
                onChange={(e) => {
                  setAreaId(e.target.value)
                  if (e.target.value) setCustomDirectory('')
                }}
                style={{ borderColor: selectedArea ? selectedArea.color : '#00ff00' }}
              >
                <option value="">Sin área</option>
                {areas.map(area => (
                  <option key={area.id} value={area.id}>{area.name}</option>
                ))}
              </select>
              {selectedArea && (
                <small style={{ color: selectedArea.color, fontSize: '11px', display: 'block', marginTop: '4px' }}>
                  📁 {directory}
                </small>
              )}
            </div>
          </div>

          {!areaId && (
            <div className="form-group">
              <label>Directorio</label>
              <DirectoryInput
                value={customDirectory}
                onChange={setCustomDirectory}
                placeholder="/path/to/project"
              />
              <small style={{ color: '#00ff00', fontSize: '11px', display: 'block', marginTop: '4px' }}>
                💡 Usa ↑↓ para navegar, Tab/Enter para seleccionar
              </small>
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label>Personalidad</label>
              <select
                value={personality}
                onChange={(e) => setPersonality(e.target.value)}
              >
                {PERSONALITIES.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
                {customPersonalities.map(p => (
                  <option key={p.id} value={p.id}>{p.name} (custom)</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Boss (opcional)</label>
              <select
                value={parentId || ''}
                onChange={(e) => setParentId(e.target.value || null)}
              >
                <option value="">Sin boss</option>
                {bossAgents.map(agent => (
                  <option key={agent.id} value={agent.id}>{agent.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Skills</label>
            <div className="skills-grid">
              {SKILLS.map(skill => (
                <button
                  key={skill.id}
                  type="button"
                  className={`skill-chip ${skills.includes(skill.id) ? 'active' : ''}`}
                  onClick={() => toggleSkill(skill.id)}
                >
                  {skill.name}
                </button>
              ))}
            </div>
            {skills.length > 0 && (
              <small style={{ color: '#00ff00', fontSize: '11px', display: 'block', marginTop: '4px' }}>
                {skills.length} skill(s) seleccionada(s)
              </small>
            )}
          </div>

          <div className="form-actions">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={!name.trim() || (!areaId && !customDirectory.trim())}>
              🚀 Crear Agente
            </button>
          </div>
        </form>


      </div>
    </div>
  )
}
