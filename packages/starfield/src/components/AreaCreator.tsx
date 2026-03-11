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
            min-width: 350px;
            color: #e0e0e0;
          }
          h2 {
            margin-bottom: 12px;
          }
          .form-group {
            margin-bottom: 20px;
          }
          label {
            display: block;
            margin-bottom: 8px;
            font-size: 14px;
          }
          .color-picker-row {
            display: flex;
            gap: 8px;
            align-items: center;
          }
          input[type="color"] {
            width: 60px;
            height: 40px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
          }
          .color-text {
            flex: 1;
            padding: 8px 12px;
            background: #0a0a0a;
            border: 1px solid #2a2a2a;
            border-radius: 4px;
            color: #e0e0e0;
            font-family: 'JetBrains Mono', monospace;
          }
          .form-actions {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
          }
          button {
            padding: 10px 16px;
            border-radius: 4px;
            cursor: pointer;
            font-family: system-ui;
            font-weight: 600;
          }
          .btn-secondary {
            background: #2a2a2a;
            border: 1px solid #3a3a3a;
            color: #e0e0e0;
          }
          .btn-primary {
            background: #00ff88;
            border: 1px solid #00ff88;
            color: #000;
          }
        `}</style>
      </div>
    </div>
  )
}
