import { useState, useEffect } from 'react'
import { useAreaStore } from '@/stores/areaStore'

interface AreaPropertiesProps {
  onClose: () => void
}

export function AreaProperties({ onClose }: AreaPropertiesProps) {
  const selectedAreaId = useAreaStore((state) => state.selectedAreaId)
  const updateArea = useAreaStore((state) => state.updateArea)
  const deleteArea = useAreaStore((state) => state.deleteArea)
  const setSelectedArea = useAreaStore((state) => state.setSelectedArea)
  const areas = useAreaStore((state) => state.areas)
  
  const selectedArea = areas.find(a => a.id === selectedAreaId)
  
  const [name, setName] = useState('')
  const [color, setColor] = useState('#00ff00')
  const [folder, setFolder] = useState('')

  useEffect(() => {
    if (selectedArea) {
      setName(selectedArea.name)
      setColor(selectedArea.color)
      setFolder(selectedArea.folder)
    }
  }, [selectedArea])

  const handleSave = () => {
    if (!selectedAreaId) return
    updateArea(selectedAreaId, { name, color, folder })
    onClose()
  }

  const handleDelete = () => {
    if (!selectedAreaId) return
    if (confirm('¿Eliminar esta área? Los agentes en esta área quedarán sin área asignada.')) {
      deleteArea(selectedAreaId)
      setSelectedArea(null)
      onClose()
    }
  }

  if (!selectedArea) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h2>Propiedades del Área</h2>
        
        <form onSubmit={(e) => { e.preventDefault(); handleSave() }}>
          <div className="form-group">
            <label>Nombre</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Color</label>
            <div className="color-picker-row">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="color-text"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Folder (directorio de trabajo)</label>
            <input
              type="text"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder="src/components"
            />
            <small style={{ color: '#666', fontSize: '12px', display: 'block', marginTop: '4px' }}>
              Directorio donde trabajarán los agentes
            </small>
          </div>

          <div className="form-actions">
            <button type="button" onClick={handleDelete} className="btn-danger">
              🗑️ Eliminar
            </button>
            <div style={{ flex: 1 }} />
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              💾 Guardar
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
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
          }
          .modal-content {
            background: #1a1a1a;
            padding: 24px;
            border-radius: 8px;
            min-width: 400px;
            color: #e0e0e0;
            max-height: 80vh;
            overflow-y: auto;
          }
          h2 {
            margin-bottom: 20px;
            color: #fff;
          }
          .form-group {
            margin-bottom: 16px;
          }
          label {
            display: block;
            margin-bottom: 6px;
            font-size: 14px;
            color: #aaa;
          }
          input[type="text"] {
            width: 100%;
            padding: 10px 12px;
            background: #0a0a0a;
            border: 1px solid #2a2a2a;
            border-radius: 4px;
            color: #e0e0e0;
            font-family: 'JetBrains Mono', monospace;
            box-sizing: border-box;
          }
          input[type="text"]:focus {
            outline: none;
            border-color: #00ff88;
          }
          .color-picker-row {
            display: flex;
            gap: 8px;
            align-items: center;
          }
          input[type="color"] {
            width: 50px;
            height: 40px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
          }
          .color-text {
            flex: 1;
          }
          .form-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-top: 24px;
            padding-top: 16px;
            border-top: 1px solid #2a2a2a;
          }
          button {
            padding: 10px 16px;
            border-radius: 4px;
            cursor: pointer;
            font-family: system-ui;
            font-weight: 600;
            border: none;
          }
          .btn-secondary {
            background: #2a2a2a;
            color: #e0e0e0;
          }
          .btn-secondary:hover {
            background: #3a3a3a;
          }
          .btn-primary {
            background: #00ff88;
            color: #000;
          }
          .btn-primary:hover {
            background: #00ee80;
          }
          .btn-danger {
            background: #ff4444;
            color: #fff;
          }
          .btn-danger:hover {
            background: #ff3333;
          }
        `}</style>
      </div>
    </div>
  )
}
