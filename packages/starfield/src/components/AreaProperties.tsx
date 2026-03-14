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
      </div>
    </div>
  )
}
