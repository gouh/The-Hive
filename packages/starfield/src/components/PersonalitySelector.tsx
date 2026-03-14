import { useState } from 'react'
import type { PersonalityType } from '@/types'

interface PersonalitySelectorProps {
  type: PersonalityType
  onChange: (type: PersonalityType) => void
  onBossChange: (isBoss: boolean) => void
}

export function PersonalitySelector({
  type,
  onChange,
  onBossChange
}: PersonalitySelectorProps) {
  const [customName, setCustomName] = useState('')
  const [customPrompt, setCustomPrompt] = useState('')

  const handleTypeChange = (newType: PersonalityType) => {
    onChange(newType)
    if (newType === 'boss') {
      onBossChange(true)
    } else if (type === 'boss') {
      onBossChange(false)
    }
  }

  return (
    <div className="personality-selector">
      <div className="personality-options">
        <button
          type="button"
          className={`personality-btn ${type === 'boss' ? 'active' : ''}`}
          onClick={() => handleTypeChange('boss')}
        >
          Boss
        </button>
        <button
          type="button"
          className={`personality-btn ${type === 'subagent' ? 'active' : ''}`}
          onClick={() => handleTypeChange('subagent')}
        >
          Subagente
        </button>
        <button
          type="button"
          className={`personality-btn ${type === 'custom' ? 'active' : ''}`}
          onClick={() => handleTypeChange('custom')}
        >
          Custom
        </button>
      </div>

      {type === 'custom' && (
        <div className="custom-editor">
          <div className="form-group">
            <label>Personality Name</label>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="e.g., Code Reviewer"
            />
          </div>

          <div className="form-group">
            <label>System Prompt</label>
            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Enter the system prompt for this personality..."
              rows={4}
            />
          </div>
        </div>
      )}

      <style>{`
        .personality-selector {
          width: 100%;
        }
        .personality-options {
          display: flex;
          gap: 4px;
        }
        .personality-btn {
          flex: 1;
          padding: 8px 12px;
          background: transparent;
          border: 1px solid rgba(0, 255, 65, 0.3);
          border-radius: 2px;
          color: rgba(0, 255, 65, 0.6);
          cursor: pointer;
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          transition: all 0.2s;
        }
        .personality-btn:hover {
          border-color: #00ff41;
          color: #00ff41;
          background: rgba(0, 255, 65, 0.05);
        }
        .personality-btn.active {
          background: rgba(0, 255, 65, 0.15);
          border-color: #00ff41;
          color: #00ff41;
          box-shadow: 0 0 8px rgba(0, 255, 65, 0.2);
        }
        .custom-editor {
          margin-top: 12px;
          padding: 12px;
          background: rgba(0, 255, 65, 0.03);
          border: 1px solid rgba(0, 255, 65, 0.15);
          border-radius: 2px;
        }
        .custom-editor .form-group {
          margin-bottom: 12px;
        }
        .custom-editor .form-group:last-child {
          margin-bottom: 0;
        }
        .custom-editor label {
          display: block;
          margin-bottom: 6px;
          font-size: 10px;
          color: rgba(0, 255, 65, 0.4);
          text-transform: uppercase;
          letter-spacing: 1px;
          font-family: 'JetBrains Mono', monospace;
        }
        .custom-editor input[type="text"],
        .custom-editor textarea {
          width: 100%;
          padding: 8px 10px;
          background: #000;
          border: 1px solid rgba(0, 255, 65, 0.3);
          border-radius: 2px;
          color: #00ff41;
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          box-sizing: border-box;
        }
        .custom-editor input:focus,
        .custom-editor textarea:focus {
          outline: none;
          border-color: #00ff41;
          box-shadow: 0 0 8px rgba(0, 255, 65, 0.3);
        }
        .custom-editor textarea {
          resize: vertical;
          min-height: 80px;
        }
      `}</style>
    </div>
  )
}
