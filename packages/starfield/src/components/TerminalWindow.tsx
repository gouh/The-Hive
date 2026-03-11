import { useState, useEffect, useRef } from 'react'
import type { TerminalLine } from '@/types'
import { useAgentStore } from '@/stores/agentStore'
import type { Agent } from '@/types'

interface TerminalWindowProps {
  areaAgents: Agent[]
  events: TerminalLine[]
  onSendMessage: (agentId: string, message: string) => void
  onPermissionResponse: (agentId: string, approved: boolean) => void
}

export function TerminalWindow({ 
  areaAgents, 
  events, 
  onSendMessage,
  onPermissionResponse
}: TerminalWindowProps) {
  const { selectedAreaAgentId, setSelectedAreaAgent } = useAgentStore()
  const [input, setInput] = useState('')
  const [pendingPermission, setPendingPermission] = useState<TerminalLine | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const activeAgent = areaAgents.find(a => a.id === selectedAreaAgentId) || areaAgents[0]

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [events])

  useEffect(() => {
    const lastEvent = events[events.length - 1]
    if (lastEvent?.type === 'permission') {
      setPendingPermission(lastEvent)
    } else {
      setPendingPermission(null)
    }
  }, [events])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (input.trim() && activeAgent) {
      onSendMessage(activeAgent.id, input.trim())
      setInput('')
    }
  }

  const handlePermissionResponse = (approved: boolean) => {
    if (activeAgent && pendingPermission) {
      onPermissionResponse(activeAgent.id, approved)
      setPendingPermission(null)
    }
  }

  const getEventStyle = (event: TerminalLine) => {
    const baseStyle: React.CSSProperties = {
      color: event.color || '#e0e0e0',
      marginBottom: '4px'
    }
    
    if (event.type === 'permission') {
      baseStyle.backgroundColor = 'rgba(255, 102, 0, 0.2)'
      baseStyle.padding = '8px'
      baseStyle.borderRadius = '4px'
      baseStyle.borderLeft = '3px solid #ff6600'
    }
    
    return baseStyle
  }

  return (
    <div className="terminal-window">
      <div className="terminal-panels">
        <div className="agent-list-panel">
          <div className="panel-header">Agentes</div>
          <div className="agent-list">
            {areaAgents.map((agent) => (
              <button
                key={agent.id}
                className={`agent-item ${agent.id === selectedAreaAgentId ? 'active' : ''}`}
                onClick={() => setSelectedAreaAgent(agent.id)}
              >
                <span className="agent-name">{agent.name}</span>
                <span className={`agent-status status-${agent.status}`}>
                  {agent.status}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="terminal-panel">
          <div className="terminal-header">
            <span>Terminal {activeAgent ? `- ${activeAgent.name}` : ''}</span>
            <span className={`status-indicator status-${activeAgent?.status || 'idle'}`}>
              {activeAgent?.status || 'idle'}
            </span>
          </div>
          
          <div className="terminal-body">
            <div className="terminal-content" ref={scrollRef}>
              {events
                .filter(event => !activeAgent || event.agentId === activeAgent.id)
                .map((event) => (
                  <div 
                    key={event.id} 
                    className="terminal-line"
                    style={getEventStyle(event)}
                  >
                    <span className="timestamp">
                      {new Date(event.timestamp).toLocaleTimeString()}
                    </span>
                    <span className="content">{event.content}</span>
                  </div>
                ))}
              
              {pendingPermission && activeAgent && (
                <div className="permission-actions">
                  <button 
                    className="btn-approve"
                    onClick={() => handlePermissionResponse(true)}
                  >
                    Aprobar
                  </button>
                  <button 
                    className="btn-deny"
                    onClick={() => handlePermissionResponse(false)}
                  >
                    Denegar
                  </button>
                </div>
              )}
            </div>
            
            <form onSubmit={handleSubmit} className="terminal-input-form">
              <span className="prompt">$</span>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="terminal-input"
                placeholder="Enter command..."
                disabled={!!pendingPermission}
              />
            </form>
          </div>
        </div>
      </div>
      
      <style>{`
        .terminal-window {
          display: flex;
          flex-direction: column;
          height: 100%;
          background: #0a0a0a;
          color: #e0e0e0;
          font-family: 'JetBrains Mono', monospace;
          font-size: 14px;
        }
        .terminal-panels {
          display: flex;
          flex: 1;
          overflow: hidden;
        }
        .agent-list-panel {
          width: 200px;
          background: #111;
          border-right: 1px solid #2a2a2a;
          display: flex;
          flex-direction: column;
        }
        .panel-header {
          padding: 12px;
          background: #1a1a1a;
          border-bottom: 1px solid #2a2a2a;
          font-weight: 600;
        }
        .agent-list {
          flex: 1;
          overflow-y: auto;
          padding: 8px;
        }
        .agent-item {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding: 10px;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 4px;
          cursor: pointer;
          width: 100%;
          text-align: left;
          gap: 4px;
          transition: background 0.2s;
        }
        .agent-item:hover {
          background: #1a1a1a;
        }
        .agent-item.active {
          background: #1a1a1a;
          border-color: #00ff00;
        }
        .agent-name {
          font-weight: 500;
        }
        .agent-status {
          font-size: 11px;
          padding: 2px 6px;
          border-radius: 3px;
          text-transform: uppercase;
        }
        .status-idle {
          background: #333;
          color: #999;
        }
        .status-working {
          background: #00ff0033;
          color: #00ff00;
        }
        .status-error {
          background: #ff000033;
          color: #ff0000;
        }
        .terminal-panel {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .terminal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 12px;
          background: #1a1a1a;
          border-bottom: 1px solid #2a2a2a;
        }
        .status-indicator {
          font-size: 12px;
          padding: 2px 8px;
          border-radius: 3px;
          text-transform: uppercase;
        }
        .status-indicator.status-idle {
          background: #333;
          color: #999;
        }
        .status-indicator.status-working {
          background: #00ff0033;
          color: #00ff00;
        }
        .status-indicator.status-error {
          background: #ff000033;
          color: #ff0000;
        }
        .terminal-body {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .terminal-content {
          flex: 1;
          overflow-y: auto;
          padding: 12px;
        }
        .terminal-line {
          display: flex;
          gap: 8px;
          word-break: break-word;
        }
        .timestamp {
          color: #666;
          flex-shrink: 0;
          min-width: 70px;
        }
        .content {
          color: #e0e0e0;
        }
        .permission-actions {
          display: flex;
          gap: 8px;
          margin-top: 12px;
          padding: 8px;
          background: rgba(255, 102, 0, 0.1);
          border-radius: 4px;
        }
        .btn-approve,
        .btn-deny {
          padding: 8px 16px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-family: inherit;
          font-weight: 600;
          transition: opacity 0.2s;
        }
        .btn-approve {
          background: #00ff00;
          color: #000;
        }
        .btn-deny {
          background: #ff0000;
          color: #fff;
        }
        .btn-approve:hover,
        .btn-deny:hover {
          opacity: 0.8;
        }
        .terminal-input-form {
          display: flex;
          align-items: center;
          padding: 8px 12px;
          border-top: 1px solid #2a2a2a;
          gap: 8px;
        }
        .prompt {
          color: #00ff00;
        }
        .terminal-input {
          flex: 1;
          background: transparent;
          border: none;
          color: #e0e0e0;
          font-family: 'JetBrains Mono', monospace;
          font-size: 14px;
          outline: none;
        }
        .terminal-input:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  )
}
