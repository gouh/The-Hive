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

        <style>{`
          .modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.95);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
            backdrop-filter: blur(4px);
          }
          .modal-content {
            background: #000000;
            padding: 28px;
            border-radius: 4px;
            color: #00ff00;
            max-height: 90vh;
            overflow-y: auto;
            border: 2px solid #00ff00;
            box-shadow: 0 0 20px rgba(0, 255, 0, 0.3), inset 0 0 20px rgba(0, 255, 0, 0.05);
          }
          .modal-wide {
            width: 700px;
            max-width: 90vw;
          }
          h2 {
            margin-bottom: 20px;
            color: #00ff00;
            text-transform: uppercase;
            letter-spacing: 2px;
            font-family: 'JetBrains Mono', monospace;
            text-shadow: 0 0 10px rgba(0, 255, 0, 0.8);
            border-bottom: 1px solid #00ff00;
            padding-bottom: 8px;
          }
          .form-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
          }
          .form-group {
            margin-bottom: 16px;
          }
          label {
            display: block;
            margin-bottom: 6px;
            font-size: 11px;
            color: #00ff00;
            text-transform: uppercase;
            letter-spacing: 1px;
            font-family: 'JetBrains Mono', monospace;
          }
          input[type="text"],
          select {
            width: 100%;
            padding: 10px 12px;
            background: #000000;
            border: 1px solid #00ff00;
            border-radius: 2px;
            color: #00ff00;
            font-family: 'JetBrains Mono', monospace;
            font-size: 13px;
            box-sizing: border-box;
            box-shadow: inset 0 0 10px rgba(0, 255, 0, 0.1);
          }
          input[type="text"]:focus,
          select:focus {
            outline: none;
            border-color: #00ff00;
            box-shadow: 0 0 10px rgba(0, 255, 0, 0.5), inset 0 0 10px rgba(0, 255, 0, 0.2);
          }
          input[type="text"]::placeholder {
            color: #006600;
          }
          select option {
            background: #000000;
            color: #00ff00;
          }
          .skills-grid {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            max-height: 150px;
            overflow-y: auto;
            padding: 8px;
            background: #000000;
            border-radius: 2px;
            border: 1px solid #00ff00;
          }
          .skill-chip {
            padding: 6px 10px;
            background: #000000;
            border: 1px solid #00ff00;
            border-radius: 2px;
            color: #00ff00;
            font-size: 11px;
            font-family: 'JetBrains Mono', monospace;
            cursor: pointer;
            transition: all 0.2s;
            text-transform: uppercase;
          }
          .skill-chip:hover {
            background: #001100;
            box-shadow: 0 0 8px rgba(0, 255, 0, 0.4);
          }
          .skill-chip.active {
            background: #00ff00;
            border-color: #00ff00;
            color: #000000;
            font-weight: 600;
            box-shadow: 0 0 10px rgba(0, 255, 0, 0.6);
          }
          .form-actions {
            display: flex;
            justify-content: flex-end;
            gap: 10px;
            margin-top: 24px;
            padding-top: 16px;
            border-top: 1px solid #00ff00;
          }
          button {
            padding: 10px 20px;
            border-radius: 2px;
            cursor: pointer;
            font-family: 'JetBrains Mono', monospace;
            font-weight: 600;
            border: 1px solid #00ff00;
            text-transform: uppercase;
            letter-spacing: 1px;
            font-size: 12px;
          }
          .btn-secondary {
            background: #000000;
            color: #00ff00;
          }
          .btn-secondary:hover {
            background: #001100;
            box-shadow: 0 0 10px rgba(0, 255, 0, 0.3);
          }
          .btn-primary {
            background: #00ff00;
            color: #000000;
            box-shadow: 0 0 10px rgba(0, 255, 0, 0.5);
          }
          .btn-primary:hover:not(:disabled) {
            background: #00ff00;
            box-shadow: 0 0 20px rgba(0, 255, 0, 0.8);
          }
          .btn-primary:disabled {
            opacity: 0.3;
            cursor: not-allowed;
            box-shadow: none;
          }
          
          /* Scrollbar */
          .modal-content::-webkit-scrollbar,
          .skills-grid::-webkit-scrollbar {
            width: 8px;
          }
          .modal-content::-webkit-scrollbar-track,
          .skills-grid::-webkit-scrollbar-track {
            background: #000000;
            border: 1px solid #00ff00;
          }
          .modal-content::-webkit-scrollbar-thumb,
          .skills-grid::-webkit-scrollbar-thumb {
            background: #00ff00;
            border-radius: 2px;
          }
          .modal-content::-webkit-scrollbar-thumb:hover,
          .skills-grid::-webkit-scrollbar-thumb:hover {
            background: #00ff00;
            box-shadow: 0 0 10px rgba(0, 255, 0, 0.8);
          }
          
          small {
            font-family: 'JetBrains Mono', monospace;
          }
        `}</style>
      </div>
    </div>
  )
}
