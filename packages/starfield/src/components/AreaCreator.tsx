import { useState } from 'react'
import { useAreaStore } from '@/stores/areaStore'

interface AreaCreatorProps {
  onClose: () => void
}

export function AreaCreator({ onClose }: AreaCreatorProps) {
  const createArea = useAreaStore((state) => state.createArea)
  const [color, setColor] = useState('#00ff00')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Just close - user will draw on battlefield
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h2>Crear Área</h2>
        <p style={{ color: '#888', marginBottom: 16 }}>
          Selecciona un color y dibuja el área en el battlefield:
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Color del Área</label>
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

          <div className="form-actions">
            <button 
              type="button" 
              onClick={() => {
                const btn = document.querySelector('button[data-start-drawing]') as HTMLButtonElement
                if (btn) btn.click()
                onClose()
              }} 
              className="btn-primary"
            >
              Comenzar a Dibujar
            </button>
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
