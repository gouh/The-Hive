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
          gap: 8px;
        }
        .personality-btn {
          flex: 1;
          padding: 10px 16px;
          background: #0a0a0a;
          border: 1px solid #2a2a2a;
          border-radius: 4px;
          color: #e0e0e0;
          cursor: pointer;
          font-family: 'JetBrains Mono', monospace;
          transition: all 0.2s;
        }
        .personality-btn.active {
          background: #00ff00;
          border-color: #00ff00;
          color: #000;
        }
        .custom-editor {
          margin-top: 16px;
          padding: 16px;
          background: #0a0a0a;
          border-radius: 4px;
        }
        .form-group {
          margin-bottom: 12px;
        }
        .form-group:last-child {
          margin-bottom: 0;
        }
        label {
          display: block;
          margin-bottom: 6px;
          font-size: 14px;
        }
        input[type="text"], textarea {
          width: 100%;
          padding: 8px 12px;
          background: #0a0a0a;
          border: 1px solid #2a2a2a;
          border-radius: 4px;
          color: #e0e0e0;
          font-family: 'JetBrains Mono', monospace;
        }
        textarea {
          resize: vertical;
          min-height: 100px;
        }
      `}</style>
    </div>
  )
}
