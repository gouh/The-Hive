import { useState } from 'react'
import { CharacterPreview } from './CharacterPreview'
import { useAreaStore } from '@/stores/areaStore'

interface CharacterSelectorProps {
  onSelectCharacter: (character: string) => void
  selectedCharacter?: string
  selectedAreaId?: string | null
}

const CHARACTERS = Array.from({ length: 12 }, (_, i) =>
  `character_${String(i + 11).padStart(2, '0')}.glb`
)

export function CharacterSelector({
  onSelectCharacter,
  selectedCharacter,
  selectedAreaId
}: CharacterSelectorProps) {
  const [previewCharacter, setPreviewCharacter] = useState(selectedCharacter || CHARACTERS[0])
  const areas = useAreaStore((state) => state.areas)
  const selectedArea = areas.find(a => a.id === selectedAreaId)

  const handleCharacterClick = (character: string) => {
    setPreviewCharacter(character)
    onSelectCharacter(character)
  }

  return (
    <div className="character-selector">
      <div className="preview-on-top">
        <CharacterPreview
          characterFile={previewCharacter}
          scale={1.0}
          emissive={selectedArea?.color}
        />
        <p className="preview-label">
          {previewCharacter.replace('.glb', '').replace('_', ' ')}
        </p>
      </div>
      
      <div className="character-grid">
        {CHARACTERS.map((character) => (
          <button
            key={character}
            type="button"
            className={`character-chip ${selectedCharacter === character ? 'active' : ''}`}
            onClick={() => handleCharacterClick(character)}
          >
            <span className="character-name">{character.replace('.glb', '').replace('_', ' ')}</span>
          </button>
        ))}
      </div>
      
      <style>{`
        .character-selector {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .preview-on-top {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }
        .preview-on-top .character-preview {
          width: 240px;
          height: 240px;
          border-radius: 8px;
          overflow: hidden;
          background: #000000;
          border: 2px solid ${selectedArea?.color || '#00ff00'};
          box-shadow: 0 0 20px rgba(0, 255, 0, 0.3);
        }
        .preview-label {
          font-size: 12px;
          font-family: 'JetBrains Mono', monospace;
          color: #aaa;
          text-transform: capitalize;
        }
        .character-grid {
          display: grid;
          grid-template-columns: repeat(8, 1fr);
          gap: 6px;
          max-height: 200px;
          overflow-y: auto;
          padding: 8px;
          background: #0a0a0a;
          border-radius: 8px;
        }
        .character-chip {
          padding: 8px 4px;
          background: #111;
          border: 1px solid #2a2a2a;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
        }
        .character-chip:hover {
          border-color: #00ff00;
          background: #1a1a1a;
        }
        .character-chip.active {
          border-color: #00ff00;
          background: #1a1a1a;
          box-shadow: 0 0 10px rgba(0, 255, 0, 0.3);
        }
        .character-name {
          font-size: 9px;
          font-family: 'JetBrains Mono', monospace;
          color: #888;
          text-align: center;
          display: block;
        }
        .character-chip.active .character-name {
          color: #00ff00;
          font-weight: 600;
        }
        
        /* Custom scrollbar */
        .character-grid::-webkit-scrollbar {
          width: 6px;
        }
        .character-grid::-webkit-scrollbar-track {
          background: #0a0a0a;
          border-radius: 3px;
        }
        .character-grid::-webkit-scrollbar-thumb {
          background: #333;
          border-radius: 3px;
        }
        .character-grid::-webkit-scrollbar-thumb:hover {
          background: #444;
        }
      `}</style>
    </div>
  )
}
