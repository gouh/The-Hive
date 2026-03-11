import { useState, useEffect, useRef } from 'react'

interface DirectoryInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

export function DirectoryInput({ value, onChange, placeholder }: DirectoryInputProps) {
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!value || value.length < 2) {
      setSuggestions([])
      return
    }

    // Generar sugerencias basadas en la ruta actual
    const generateSuggestions = () => {
      const parts = value.split('/')
      const suggestions: string[] = []
      
      // Si empieza con /, sugerir rutas absolutas
      if (value.startsWith('/')) {
        const base = '/Users/hugh'
        suggestions.push(base)
        suggestions.push(`${base}/Documents`)
        suggestions.push(`${base}/Documents/projects`)
        suggestions.push(`${base}/Documents/projects/personal`)
        suggestions.push(`${base}/Documents/projects/personal/opencode-starfield`)
        suggestions.push(`${base}/Documents/projects/personal/opencode-manager`)
        suggestions.push(`${base}/Desktop`)
        suggestions.push(`${base}/Downloads`)
      } else if (value.startsWith('~')) {
        suggestions.push('~/Documents')
        suggestions.push('~/Documents/projects')
        suggestions.push('~/Desktop')
        suggestions.push('~/Downloads')
      } else {
        // Rutas relativas
        suggestions.push('./packages')
        suggestions.push('./src')
        suggestions.push('../')
      }
      
      // Filtrar por lo que el usuario ha escrito
      const filtered = suggestions.filter(s => 
        s.toLowerCase().startsWith(value.toLowerCase()) ||
        s.toLowerCase().includes(value.toLowerCase())
      )
      
      setSuggestions(filtered.slice(0, 10))
      setShowSuggestions(filtered.length > 0)
    }

    generateSuggestions()
  }, [value])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(prev => (prev + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(prev => (prev - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      onChange(suggestions[selectedIndex])
      setShowSuggestions(false)
    } else if (e.key === 'Escape') {
      setShowSuggestions(false)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      onChange(suggestions[selectedIndex])
      setShowSuggestions(false)
    }
  }

  const handleSelect = (path: string) => {
    onChange(path)
    setShowSuggestions(false)
    inputRef.current?.focus()
  }

  return (
    <div style={{ position: 'relative' }}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => value && suggestions.length > 0 && setShowSuggestions(true)}
        placeholder={placeholder}
        autoComplete="off"
      />
      {showSuggestions && suggestions.length > 0 && (
        <div className="autocomplete-dropdown">
          {suggestions.map((path, index) => (
            <div
              key={path}
              className={`autocomplete-item ${index === selectedIndex ? 'selected' : ''}`}
              onClick={() => handleSelect(path)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              📁 {path}
            </div>
          ))}
        </div>
      )}
      <style>{`
        .autocomplete-dropdown {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          background: #000000;
          border: 1px solid #00ff00;
          border-top: none;
          max-height: 200px;
          overflow-y: auto;
          z-index: 1000;
          box-shadow: 0 4px 10px rgba(0, 255, 0, 0.3);
        }
        .autocomplete-item {
          padding: 8px 12px;
          color: #00ff00;
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          cursor: pointer;
          border-bottom: 1px solid #003300;
        }
        .autocomplete-item:hover,
        .autocomplete-item.selected {
          background: #001100;
          box-shadow: inset 0 0 10px rgba(0, 255, 0, 0.2);
        }
        .autocomplete-item:last-child {
          border-bottom: none;
        }
        .autocomplete-dropdown::-webkit-scrollbar {
          width: 6px;
        }
        .autocomplete-dropdown::-webkit-scrollbar-track {
          background: #000000;
        }
        .autocomplete-dropdown::-webkit-scrollbar-thumb {
          background: #00ff00;
          border-radius: 2px;
        }
      `}</style>
    </div>
  )
}
