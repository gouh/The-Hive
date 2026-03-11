import { useState, useEffect, useRef, useCallback } from 'react'
import React from 'react'
import { io } from 'socket.io-client'
import { useAgentStore } from '@/stores/agentStore'
import { MessageRenderer } from './MessageRenderer'
import { 
  Bot, User, Settings, Brain, Lightbulb, 
  Code, List, Link, AlertCircle, Info, 
  ChevronRight, ChevronDown, Trash2, X 
} from 'lucide-react'

const CORE_BACKEND_URL = 'http://localhost:5003'

interface TerminalModalProps {
  agentId: string
  onClose: () => void
}

interface TerminalMessage {
  id: string
  type: 'user' | 'agent' | 'system' | 'tool' | 'error' | 'thinking'
  content: string
  timestamp: number
  metadata?: Record<string, unknown>
  thinking?: string
  reasoning?: string
}

export function TerminalModal({ agentId, onClose }: TerminalModalProps) {
  const agent = useAgentStore((state) => state.agents.find(a => a.id === agentId))
  const updateAgent = useAgentStore((state) => state.updateAgent)
  const deleteAgent = useAgentStore((state) => state.deleteAgent)
  const [messages, setMessages] = useState<TerminalMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isStreaming, setIsStreaming] = useState(false)
  const [expandedMessages, setExpandedMessages] = useState<Set<string>>(new Set())
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const eventSourceRef = useRef<ReturnType<typeof io> | null>(null)
  const streamBufferRef = useRef<string>('')
  const streamTimerRef = useRef<NodeJS.Timeout | null>(null)
  const historyLoadedRef = useRef(false)

  // Initialize or restore session
  useEffect(() => {
    // Reset history flag on mount
    historyLoadedRef.current = false
    
    const initSession = async () => {
      setIsLoading(true)
      
      // Check if agent already has a session
      if (agent?.sessionId) {
        setSessionId(agent.sessionId)
        setIsConnected(true)
        setIsLoading(false)
        // History will be loaded via Socket.IO
        return
      }
      
      // Create new session
      try {
        const response = await fetch(`${CORE_BACKEND_URL}/global/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agentId,
            title: `${agent?.name || 'Agent'} - ${agent?.personality || 'Session'}`,
            directory: agent?.directory || process.cwd(),
            skills: agent?.skills || [],
            personality: agent?.personality || 'Custom',
            initialPrompt: `Your name is ${agent?.name}. You are a ${agent?.personality} personality AI agent specialized in helping with development tasks. Always introduce yourself as ${agent?.name} when asked who you are.`
          })
        })
        
        if (response.ok) {
          const session = await response.json()
          setSessionId(session.id)
          setIsConnected(true)
          updateAgent(agentId, { sessionId: session.id })
          
          const initMsg = {
            id: 'init',
            type: 'system' as const,
            content: `Session initialized for ${agent?.name}`,
            timestamp: Date.now()
          }
          setMessages([initMsg])
          historyLoadedRef.current = true
        }
      } catch (error) {
        setMessages([{
          id: 'error-init',
          type: 'error',
          content: `Failed to initialize: ${error}`,
          timestamp: Date.now()
        }])
        historyLoadedRef.current = true
      } finally {
        setIsLoading(false)
      }
    }
    
    initSession()
    
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
      if (streamTimerRef.current) {
        clearTimeout(streamTimerRef.current)
      }
    }
  }, [agentId, agent?.name, agent?.personality, agent?.directory, agent?.sessionId, updateAgent])

  // Socket.IO Event Stream
  useEffect(() => {
    if (!sessionId) return

    const socket = io(CORE_BACKEND_URL, {
      query: { agents: agentId },
      transports: ['websocket']
    })
    
    eventSourceRef.current = socket

    const flushBuffer = () => {
      if (streamBufferRef.current) {
        const content = streamBufferRef.current.trim()
        
        if (content) {
          setMessages(prev => {
            const lastMsg = prev[prev.length - 1]
            // Merge if last message is agent and within 5 seconds
            if (lastMsg && lastMsg.type === 'agent' && Date.now() - lastMsg.timestamp < 5000) {
              return [
                ...prev.slice(0, -1),
                {
                  ...lastMsg,
                  content: lastMsg.content + content
                }
              ]
            }
            
            return [...prev, {
              id: `msg-${Date.now()}`,
              type: 'agent',
              content: content,
              timestamp: Date.now()
            }]
          })
        }
        streamBufferRef.current = ''
      }
      setIsStreaming(false)
    }

    const handleConnect = () => {
      console.log('[TerminalModal] Socket connected, requesting history for:', sessionId)
      setIsConnected(true)
      socket.emit('get_history', { sessionId })
    }

    const handleMessage = (msg: any) => {
      console.log('[TerminalModal] Received message:', msg.type, 'historyLoaded:', historyLoadedRef.current)
      
      if (msg.type === 'session.message' && msg.sessionId === sessionId) {
        const data = msg.message
        
        if (data.content) {
          setIsStreaming(true)
          streamBufferRef.current += data.content
          
          if (streamTimerRef.current) clearTimeout(streamTimerRef.current)
          streamTimerRef.current = setTimeout(flushBuffer, 300)
        }
      } else if (msg.type === 'session.history' && msg.sessionId === sessionId) {
        // Load history only once per modal mount
        if (historyLoadedRef.current) {
          console.log('[TerminalModal] Ignoring duplicate history')
          return
        }
        
        console.log('[TerminalModal] Loading history, count:', msg.data?.length)
        const history = msg.data || []
        
        // Deduplicate messages by content and timestamp proximity
        const seen = new Map<string, any>()
        const deduped: any[] = []
        
        history.forEach((h: any) => {
          // Backend sends { ...msg, message: parsedContent }
          const messageData = h.message || {}
          const content = messageData.content || ''
          
          const key = `${messageData.type}-${content.substring(0, 100)}`
          const existing = seen.get(key)
          
          // If same content within 2 seconds, skip
          if (existing && Math.abs(existing.timestamp - h.timestamp) < 2000) {
            return
          }
          
          const msg = {
            id: `hist-${h.id}`,
            type: messageData.type === 'assistant' ? 'agent' : messageData.type || 'agent',
            content: content,
            timestamp: h.timestamp,
            thinking: messageData.metadata?.thinking,
            reasoning: messageData.metadata?.reasoning
          }
          
          seen.set(key, msg)
          deduped.push(msg)
        })
        
        setMessages(deduped)
        historyLoadedRef.current = true
      }
    }

    const handleDisconnect = () => {
      setIsConnected(false)
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        type: 'error',
        content: 'Connection lost',
        timestamp: Date.now()
      }])
    }

    // Register listeners
    socket.on('connect', handleConnect)
    socket.on('message', handleMessage)
    socket.on('disconnect', handleDisconnect)

    return () => {
      if (streamTimerRef.current) clearTimeout(streamTimerRef.current)
      
      // Remove all listeners before disconnecting
      socket.off('connect', handleConnect)
      socket.off('message', handleMessage)
      socket.off('disconnect', handleDisconnect)
      
      // Disconnect socket when modal closes
      socket.disconnect()
    }
  }, [sessionId, agentId])

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  const handleSendMessage = useCallback(async () => {
    if (!inputValue.trim() || !sessionId) return

    const userMessage: TerminalMessage = {
      id: `msg-${Date.now()}`,
      type: 'user',
      content: inputValue.trim(),
      timestamp: Date.now()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsStreaming(true)

    try {
      const response = await fetch(`${CORE_BACKEND_URL}/global/session/${sessionId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: inputValue.trim() })
      })
      
      if (!response.ok) {
        const errorText = await response.text()
        
        // Check if session was lost on server restart
        if (errorText.includes('Sessions are lost on server restart')) {
          setIsStreaming(false)
          setMessages(prev => [...prev, {
            id: `error-${Date.now()}`,
            type: 'error',
            content: 'Session lost due to server restart. Please close and reopen this chat to create a new session.',
            timestamp: Date.now()
          }])
          
          // Clear the sessionId from the agent to force new session creation
          updateAgent(agentId, { sessionId: undefined })
          return
        }
        
        throw new Error('Failed to send message')
      }
    } catch (error) {
      setIsStreaming(false)
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        type: 'error',
        content: `Error: ${error}`,
        timestamp: Date.now()
      }])
    }
  }, [inputValue, sessionId, agentId, updateAgent])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleDeleteAgent = async () => {
    if (!confirm(`Delete agent "${agent?.name}"? This will end the session and remove the agent.`)) {
      return
    }

    // Abort session if exists
    if (sessionId) {
      try {
        await fetch(`${CORE_BACKEND_URL}/global/session/${sessionId}/abort`, {
          method: 'POST'
        })
      } catch (error) {
        console.error('Failed to abort session:', error)
      }
    }

    // Delete agent from store
    deleteAgent(agentId)
    
    // Close modal
    onClose()
  }

  if (!agent) return null

  return (
    <div className="terminal-fullscreen" onClick={onClose}>
      <div className="terminal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="terminal-header">
          <div className="terminal-title">
            <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`} />
            <span className="agent-name">{agent.name}</span>
            <span className="separator">|</span>
            <span className="agent-personality">{agent.personality}</span>
            <span className="separator">|</span>
            <span className="agent-skills">{agent.skills.length} skills</span>
            <span className="separator">|</span>
            <span className="agent-dir">{agent.directory || '~'}</span>
            <span className="separator">|</span>
            <span className="session-id">{sessionId?.slice(0, 8)}</span>
          </div>
          <div className="header-actions">
            <button onClick={handleDeleteAgent} className="btn-delete" title="Delete agent">
              <Trash2 size={16} />
            </button>
            <button onClick={onClose} className="btn-close">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="terminal-output">
          {isLoading ? (
            <div className="loading">
              <span className="spinner">⣾</span> Initializing session...
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div key={msg.id} className={`msg-wrapper msg-wrapper-${msg.type}`}>
                  {msg.type === 'user' ? (
                    /* User message - simple line */
                    <div className="msg-user-line">
                      <span className="user-icon">▶</span>
                      <span className="user-time">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                      <span className="user-label">[USER]</span>
                      <span className="user-content">{msg.content}</span>
                    </div>
                  ) : msg.type === 'agent' ? (
                    /* Agent response - decorated card */
                    <div className="agent-card">
                      <div className="card-glow"></div>
                      <div className="card-header">
                        <Bot className="agent-avatar" size={20} />
                        <span className="agent-label">ASSISTANT</span>
                        <span className="agent-time">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div className="card-body">
                        {/* Parse and render response with sections */}
                        {(() => {
                          const content = msg.content
                          const sections: Array<{ type: string; content: string; language?: string }> = []
                          
                          let remaining = content
                          
                          // Extract tool usage (lines with "using tool:" and completion status)
                          const toolRegex = /^(.*?using tool:.*?(?:✓|✗).*?(?:Completed|Failed).*?)(?=\n\n|\n[A-Z]|$)/s
                          const toolMatch = remaining.match(toolRegex)
                          if (toolMatch) {
                            sections.push({ type: 'tool', content: toolMatch[1].trim() })
                            remaining = remaining.slice(toolMatch[0].length).trim()
                          }
                          
                          // Extract blockquote sections (> prefix)
                          const quoteMatch = remaining.match(/^((?:>.*\n?)+)/m)
                          if (quoteMatch) {
                            sections.push({ type: 'quote', content: quoteMatch[1].replace(/^>\s*/gm, '').trim() })
                            remaining = remaining.slice(quoteMatch[0].length).trim()
                          }
                          
                          // Extract references (at the end)
                          const refMatch = remaining.match(/\n(References?:[\s\S]+)$/i)
                          if (refMatch) {
                            sections.push({ type: 'references', content: refMatch[1].trim() })
                            remaining = remaining.slice(0, -refMatch[0].length).trim()
                          }
                          
                          // Parse remaining content
                          if (remaining) {
                            const lines = remaining.split('\n')
                            let i = 0
                            
                            while (i < lines.length) {
                              const line = lines[i]
                              
                              // Code blocks
                              if (line.startsWith('```')) {
                                const language = line.slice(3).trim()
                                const codeLines: string[] = []
                                i++
                                while (i < lines.length && !lines[i].startsWith('```')) {
                                  codeLines.push(lines[i])
                                  i++
                                }
                                sections.push({ type: 'code', content: codeLines.join('\n'), language })
                                i++
                                continue
                              }
                              
                              // Headings
                              if (line.match(/^#{1,3}\s/)) {
                                sections.push({ type: 'heading', content: line.replace(/^#{1,3}\s/, '') })
                                i++
                                continue
                              }
                              
                              // Lists
                              if (line.match(/^[\-\*\+]\s/) || line.match(/^\d+\.\s/)) {
                                const listLines: string[] = []
                                while (i < lines.length && (lines[i].match(/^[\-\*\+]\s/) || lines[i].match(/^\d+\.\s/) || (lines[i].match(/^\s+/) && lines[i].trim()))) {
                                  listLines.push(lines[i])
                                  i++
                                }
                                sections.push({ type: 'list', content: listLines.join('\n') })
                                continue
                              }
                              
                              // Regular text paragraphs
                              const textLines: string[] = []
                              while (i < lines.length && !lines[i].match(/^```|^#{1,3}\s|^[\-\*\+]\s|^\d+\.\s/)) {
                                if (lines[i].trim()) {
                                  textLines.push(lines[i])
                                } else if (textLines.length > 0) {
                                  // Empty line ends paragraph
                                  break
                                }
                                i++
                              }
                              if (textLines.length > 0) {
                                sections.push({ type: 'text', content: textLines.join(' ') })
                              }
                              
                              // Skip empty lines
                              while (i < lines.length && !lines[i].trim()) {
                                i++
                              }
                            }
                          }
                          
                          return sections.map((section, idx) => {
                            if (section.type === 'tool') {
                              return (
                                <div key={idx} className="response-tool">
                                  <Settings className="tool-icon" size={16} />
                                  <span className="tool-text">{section.content}</span>
                                </div>
                              )
                            }
                            
                            if (section.type === 'quote') {
                              return (
                                <div key={idx} className="response-quote">
                                  <div className="quote-bar"></div>
                                  <div className="quote-content">{section.content}</div>
                                </div>
                              )
                            }
                            
                            if (section.type === 'references') {
                              return (
                                <div key={idx} className="response-references">
                                  <div className="ref-header">
                                    <Link className="ref-icon" size={14} />
                                    <span className="ref-label">REFERENCES</span>
                                  </div>
                                  <div className="ref-content">
                                    {section.content.split('\n').slice(1).map((ref, i) => (
                                      <div key={i} className="ref-item">{ref}</div>
                                    ))}
                                  </div>
                                </div>
                              )
                            }
                            
                            if (section.type === 'heading') {
                              return (
                                <div key={idx} className="response-heading">
                                  <ChevronRight className="heading-icon" size={14} />
                                  {section.content}
                                </div>
                              )
                            }
                            
                            if (section.type === 'code') {
                              const isLong = section.content.split('\n').length > 10
                              const [collapsed, setCollapsed] = React.useState(isLong)
                              
                              return (
                                <div key={idx} className="response-code">
                                  <div className="code-header">
                                    <Code className="code-icon" size={14} />
                                    <span className="code-label">{section.language?.toUpperCase() || 'CODE'}</span>
                                    {isLong && (
                                      <button 
                                        className="code-toggle"
                                        onClick={() => setCollapsed(!collapsed)}
                                      >
                                        {collapsed ? 'Expand' : 'Collapse'}
                                      </button>
                                    )}
                                  </div>
                                  <pre className={`code-content ${collapsed ? 'collapsed' : ''}`}>
                                    {section.content}
                                  </pre>
                                </div>
                              )
                            }
                            
                            if (section.type === 'list') {
                              return (
                                <div key={idx} className="response-list">
                                  <List className="list-icon" size={16} />
                                  <div className="list-content">
                                    {section.content.split('\n').map((item, i) => (
                                      <div key={i} className="list-item">{item}</div>
                                    ))}
                                  </div>
                                </div>
                              )
                            }
                            
                            return (
                              <div key={idx} className="response-text">
                                {section.content}
                              </div>
                            )
                          })
                        })()}
                      </div>
                      
                      {/* Expandable process details */}
                      {(msg.thinking || msg.reasoning) && (
                        <div className="card-footer">
                          <button 
                            className="details-toggle"
                            onClick={() => {
                              setExpandedMessages(prev => {
                                const next = new Set(prev)
                                if (next.has(msg.id)) {
                                  next.delete(msg.id)
                                } else {
                                  next.add(msg.id)
                                }
                                return next
                              })
                            }}
                          >
                            {expandedMessages.has(msg.id) ? 
                              <ChevronDown className="toggle-icon" size={14} /> : 
                              <ChevronRight className="toggle-icon" size={14} />
                            }
                            <span>View process details</span>
                          </button>
                          
                          {expandedMessages.has(msg.id) && (
                            <div className="process-container">
                              {msg.thinking && (
                                <div className="process-card thinking-card">
                                  <Lightbulb className="process-icon" size={16} />
                                  <div className="process-label">Thinking</div>
                                  <div className="process-text">{msg.thinking}</div>
                                </div>
                              )}
                              {msg.reasoning && (
                                <div className="process-card reasoning-card">
                                  <Brain className="process-icon" size={16} />
                                  <div className="process-label">Reasoning</div>
                                  <div className="process-text">{msg.reasoning}</div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* System/Tool/Error - minimal */
                    <div className={`msg-system msg-${msg.type}`}>
                      {msg.type === 'tool' ? <Settings size={14} className="sys-icon" /> :
                       msg.type === 'error' ? <AlertCircle size={14} className="sys-icon" /> :
                       <Info size={14} className="sys-icon" />}
                      <span className="sys-time">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                      <span className="sys-label">[{msg.type.toUpperCase()}]</span>
                      <span className="sys-content">{msg.content}</span>
                    </div>
                  )}
                </div>
              ))}
              {isStreaming && (
                <div className="msg msg-streaming">
                  <span className="msg-prefix">⟳</span>
                  <span className="msg-time">{new Date().toLocaleTimeString()}</span>
                  <span className="msg-label">[THINKING]</span>
                  <span className="thinking-dots">
                    <span className="dot">.</span>
                    <span className="dot">.</span>
                    <span className="dot">.</span>
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input */}
        <div className="terminal-input">
          <span className="prompt">$</span>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            disabled={!sessionId || isLoading}
            autoFocus
          />
        </div>

        <style>{`
          .terminal-fullscreen {
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.95);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999;
            backdrop-filter: blur(8px);
          }
          
          .terminal-container {
            width: 95vw;
            height: 95vh;
            background: #000;
            border: 2px solid #00ff41;
            border-radius: 8px;
            display: flex;
            flex-direction: column;
            box-shadow: 0 0 60px rgba(0, 255, 65, 0.3), inset 0 0 40px rgba(0, 255, 65, 0.05);
            font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
          }
          
          .terminal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 12px 20px;
            background: linear-gradient(180deg, #001a0d 0%, #000 100%);
            border-bottom: 1px solid #00ff41;
          }
          
          .terminal-title {
            display: flex;
            align-items: center;
            gap: 12px;
            color: #00ff41;
            font-size: 14px;
            font-weight: 600;
          }
          
          .status-dot {
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: #666;
          }
          
          .status-dot.connected {
            background: #00ff41;
            box-shadow: 0 0 10px #00ff41;
            animation: pulse 2s infinite;
          }
          
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
          
          .agent-name {
            color: #00ff41;
            text-transform: uppercase;
            letter-spacing: 1px;
            font-weight: 700;
          }
          
          .separator {
            color: #006622;
          }
          
          .agent-personality {
            color: #00cc33;
            font-size: 12px;
          }
          
          .agent-skills {
            color: #00aa2e;
            font-size: 11px;
          }
          
          .agent-dir {
            color: #008822;
            font-size: 11px;
            font-style: italic;
          }
          
          .session-id {
            color: #006622;
            font-size: 10px;
            font-family: monospace;
          }
          
          .btn-close {
            background: transparent;
            border: 1px solid #00ff41;
            color: #00ff41;
            font-size: 18px;
            width: 32px;
            height: 32px;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s;
          }
          
          .btn-close:hover {
            background: #00ff41;
            color: #000;
            box-shadow: 0 0 20px rgba(0, 255, 65, 0.5);
          }
          
          .header-actions {
            display: flex;
            gap: 8px;
          }
          
          .btn-delete {
            background: transparent;
            border: 1px solid #ff4444;
            color: #ff4444;
            font-size: 16px;
            width: 32px;
            height: 32px;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s;
          }
          
          .btn-delete:hover {
            background: #ff4444;
            color: #000;
            box-shadow: 0 0 20px rgba(255, 68, 68, 0.5);
          }
          
          .msg {
            display: grid;
            grid-template-columns: 20px auto auto 1fr;
            gap: 8px;
            padding: 8px;
            font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
            line-height: 1.4;
            background: rgba(0, 255, 65, 0.05);
            border-left: 2px solid #006622;
            border-radius: 4px;
          }
          
          .terminal-output {
            flex: 1;
            overflow-y: auto;
            padding: 20px;
            background: #000;
            color: #00ff41;
            font-size: 14px;
            line-height: 1.6;
          }
          
          .loading {
            display: flex;
            align-items: center;
            gap: 12px;
            color: #00aa2e;
          }
          
          .spinner {
            animation: spin 0.8s linear infinite;
          }
          
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
          
          .msg-wrapper {
            margin-bottom: 16px;
          }
          
          /* User messages - simple cyan line */
          .msg-user-line {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 12px;
            background: rgba(0, 255, 255, 0.05);
            border-left: 3px solid #00ffff;
            border-radius: 4px;
            font-family: 'JetBrains Mono', monospace;
          }
          
          .user-icon {
            color: #00ffff;
            font-size: 12px;
          }
          
          .user-time {
            color: #006666;
            font-size: 10px;
          }
          
          .user-label {
            color: #00aaaa;
            font-size: 11px;
            font-weight: 700;
          }
          
          .user-content {
            color: #00ffff;
            flex: 1;
            line-height: 1.5;
          }
          
          /* Agent response - decorated card */
          .agent-card {
            position: relative;
            background: linear-gradient(135deg, #001a0d 0%, #000 100%);
            border: 1px solid #00ff41;
            border-radius: 12px;
            padding: 16px;
            box-shadow: 
              0 4px 16px rgba(0, 0, 0, 0.4),
              0 0 40px rgba(0, 255, 65, 0.1),
              inset 0 1px 0 rgba(0, 255, 65, 0.2);
            overflow: hidden;
          }
          
          .card-glow {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 2px;
            background: linear-gradient(90deg, 
              transparent 0%, 
              #00ff41 50%, 
              transparent 100%);
            animation: glow-slide 3s ease-in-out infinite;
          }
          
          @keyframes glow-slide {
            0%, 100% { opacity: 0.3; transform: translateX(-100%); }
            50% { opacity: 1; transform: translateX(100%); }
          }
          
          .card-header {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 12px;
            padding-bottom: 10px;
            border-bottom: 1px solid rgba(0, 255, 65, 0.2);
          }
          
          .agent-avatar {
            color: #00ff41;
            filter: drop-shadow(0 0 8px rgba(0, 255, 65, 0.5));
          }
          
          .agent-label {
            color: #00ff41;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 1px;
            text-transform: uppercase;
          }
          
          .agent-time {
            margin-left: auto;
            color: #006622;
            font-size: 10px;
            font-family: monospace;
          }
          
          .card-body {
            padding: 8px 0;
          }
          
          .response-heading {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 10px 14px;
            margin: 8px 0;
            background: linear-gradient(90deg, rgba(0, 255, 65, 0.15) 0%, transparent 100%);
            border-left: 4px solid #00ff41;
            border-radius: 4px;
            color: #00ff41;
            font-weight: 700;
            font-size: 15px;
            box-shadow: 0 0 20px rgba(0, 255, 65, 0.2);
          }
          
          .heading-icon {
            flex-shrink: 0;
            opacity: 0.7;
          }
          
          .response-code {
            margin: 12px 0;
            background: rgba(0, 170, 255, 0.08);
            border: 1px solid rgba(0, 170, 255, 0.3);
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 
              0 0 20px rgba(0, 170, 255, 0.15),
              inset 0 0 30px rgba(0, 0, 0, 0.3);
          }
          
          .code-header {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px 12px;
            background: rgba(0, 170, 255, 0.15);
            border-bottom: 1px solid rgba(0, 170, 255, 0.3);
          }
          
          .code-icon {
            color: #00aaff;
            flex-shrink: 0;
          }
          
          .code-label {
            color: #00aaff;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 1px;
          }
          
          .code-toggle {
            margin-left: auto;
            background: rgba(0, 170, 255, 0.2);
            border: 1px solid rgba(0, 170, 255, 0.4);
            color: #00aaff;
            padding: 4px 10px;
            font-size: 10px;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s;
          }
          
          .code-toggle:hover {
            background: rgba(0, 170, 255, 0.3);
            box-shadow: 0 0 10px rgba(0, 170, 255, 0.3);
          }
          
          .code-content {
            padding: 12px;
            color: #00aaff;
            font-family: 'JetBrains Mono', monospace;
            font-size: 13px;
            line-height: 1.6;
            overflow-x: auto;
            max-height: none;
            transition: max-height 0.3s ease;
          }
          
          .code-content.collapsed {
            max-height: 200px;
            overflow: hidden;
            position: relative;
          }
          
          .code-content.collapsed::after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 0;
            right: 0;
            height: 60px;
            background: linear-gradient(transparent, rgba(0, 20, 40, 0.95));
          }
          
          .response-list {
            display: flex;
            gap: 12px;
            margin: 12px 0;
            padding: 12px 14px;
            background: rgba(255, 170, 0, 0.08);
            border: 1px solid rgba(255, 170, 0, 0.3);
            border-radius: 8px;
            box-shadow: 
              0 0 20px rgba(255, 170, 0, 0.15),
              inset 0 0 30px rgba(0, 0, 0, 0.3);
          }
          
          .list-icon {
            color: #ffaa00;
            flex-shrink: 0;
            margin-top: 4px;
          }
          
          .list-content {
            flex: 1;
          }
          
          .list-item {
            color: #00ff41;
            line-height: 1.7;
            font-size: 14px;
            margin-bottom: 4px;
          }
          
          .response-tool {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 14px;
            margin: 8px 0;
            background: rgba(255, 0, 255, 0.08);
            border: 1px solid rgba(255, 0, 255, 0.3);
            border-radius: 6px;
            color: #ff00ff;
            font-size: 13px;
            box-shadow: 0 0 15px rgba(255, 0, 255, 0.15);
          }
          
          .tool-icon {
            flex-shrink: 0;
          }
          
          .tool-text {
            flex: 1;
            line-height: 1.5;
          }
          
          .response-quote {
            position: relative;
            padding: 12px 16px 12px 20px;
            margin: 12px 0;
            background: rgba(0, 255, 65, 0.05);
            border-radius: 6px;
            box-shadow: inset 0 0 20px rgba(0, 0, 0, 0.2);
          }
          
          .quote-bar {
            position: absolute;
            left: 0;
            top: 0;
            bottom: 0;
            width: 4px;
            background: linear-gradient(180deg, #00ff41 0%, #00aa2e 100%);
            border-radius: 4px 0 0 4px;
          }
          
          .quote-content {
            color: #00ff41;
            font-size: 14px;
            line-height: 1.7;
            white-space: pre-wrap;
          }
          
          .response-references {
            margin: 16px 0 8px 0;
            padding: 12px;
            background: rgba(100, 100, 255, 0.08);
            border: 1px solid rgba(100, 100, 255, 0.3);
            border-radius: 8px;
            box-shadow: 0 0 20px rgba(100, 100, 255, 0.15);
          }
          
          .ref-header {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 1px solid rgba(100, 100, 255, 0.2);
          }
          
          .ref-icon {
            flex-shrink: 0;
          }
          
          .ref-label {
            color: #6666ff;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 1px;
          }
          
          .ref-content {
            display: flex;
            flex-direction: column;
            gap: 6px;
          }
          
          .ref-item {
            color: #8888ff;
            font-size: 12px;
            line-height: 1.5;
            padding-left: 8px;
          }
            color: #00ff41;
            line-height: 1.7;
            font-size: 14px;
            margin: 8px 0;
            white-space: pre-wrap;
            word-break: break-word;
          }
          
          .response-content {
            color: #00ff41;
            line-height: 1.7;
            font-size: 14px;
            white-space: pre-wrap;
            word-break: break-word;
          }
          
          .card-footer {
            margin-top: 12px;
            padding-top: 12px;
            border-top: 1px solid rgba(0, 255, 65, 0.15);
          }
          
          .details-toggle {
            display: flex;
            align-items: center;
            gap: 8px;
            background: rgba(0, 170, 46, 0.15);
            border: 1px solid rgba(0, 255, 65, 0.3);
            color: #00ff41;
            padding: 8px 14px;
            font-size: 11px;
            font-family: 'JetBrains Mono', monospace;
            cursor: pointer;
            border-radius: 6px;
            transition: all 0.2s;
            width: 100%;
            justify-content: center;
          }
          
          .details-toggle:hover {
            background: rgba(0, 255, 65, 0.2);
            border-color: #00ff41;
            box-shadow: 0 0 15px rgba(0, 255, 65, 0.3);
          }
          
          .toggle-icon {
            flex-shrink: 0;
          }
          
          .process-container {
            margin-top: 12px;
            display: flex;
            flex-direction: column;
            gap: 10px;
          }
          
          .process-card {
            position: relative;
            padding: 12px 14px;
            border-radius: 8px;
            border-left: 4px solid;
            box-shadow: inset 0 0 20px rgba(0, 0, 0, 0.3);
          }
          
          .thinking-card {
            background: linear-gradient(135deg, rgba(0, 170, 255, 0.12) 0%, rgba(0, 100, 200, 0.08) 100%);
            border-left-color: #00aaff;
            box-shadow: 
              inset 0 0 20px rgba(0, 0, 0, 0.3),
              0 2px 8px rgba(0, 170, 255, 0.2);
          }
          
          .reasoning-card {
            background: linear-gradient(135deg, rgba(255, 170, 0, 0.12) 0%, rgba(200, 100, 0, 0.08) 100%);
            border-left-color: #ffaa00;
            box-shadow: 
              inset 0 0 20px rgba(0, 0, 0, 0.3),
              0 2px 8px rgba(255, 170, 0, 0.2);
          }
          
          .process-icon {
            flex-shrink: 0;
            margin-bottom: 6px;
          }
          
          .process-label {
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
          }
          
          .thinking-card .process-label {
            color: #00aaff;
          }
          
          .reasoning-card .process-label {
            color: #ffaa00;
          }
          
          .process-text {
            font-size: 13px;
            line-height: 1.6;
            color: #00ff41;
            opacity: 0.95;
            white-space: pre-wrap;
          }
          
          /* System messages */
          .msg-system {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 6px 10px;
            background: rgba(255, 255, 255, 0.03);
            border-left: 2px solid;
            border-radius: 3px;
            font-family: 'JetBrains Mono', monospace;
            font-size: 12px;
          }
          
          .msg-tool {
            border-left-color: #ff00ff;
          }
          
          .msg-error {
            border-left-color: #ff0000;
          }
          
          .sys-icon {
            flex-shrink: 0;
          }
          
          .msg-tool .sys-icon {
            color: #ff00ff;
          }
          
          .msg-error .sys-icon {
            color: #ff0000;
          }
          
          .sys-time {
            color: #666;
            font-size: 10px;
          }
          
          .sys-label {
            font-size: 10px;
            font-weight: 700;
          }
          
          .msg-tool .sys-label {
            color: #ff00ff;
          }
          
          .msg-error .sys-label {
            color: #ff0000;
          }
          
          .sys-content {
            color: #00ff41;
            opacity: 0.8;
            flex: 1;
          }
          
          .msg-prefix {
            color: #00ff41;
            font-weight: 700;
          }
          
          .msg-time {
            color: #006622;
            font-size: 11px;
          }
          
          .msg-type {
            color: #00aa2e;
            font-size: 11px;
            font-weight: 700;
            min-width: 60px;
            flex-shrink: 0;
          }
          
          .msg-label {
            color: #00aa2e;
            font-size: 11px;
            font-weight: 700;
            min-width: 70px;
          }
          
          .msg-content {
            color: #00ff41;
            word-break: break-word;
            white-space: pre-wrap;
          }
          
          .msg-user .msg-type {
            color: #00ffff;
          }
          
          .msg-user .msg-prefix {
            color: #00ffff;
          }
          
          .msg-user .msg-label {
            color: #00ffff;
          }
          
          .msg-user .msg-content {
            color: #00ffff;
          }
          
          .msg-system .msg-type {
            color: #ffff00;
          }
          
          .msg-system .msg-prefix {
            color: #ffff00;
          }
          
          .msg-system .msg-label {
            color: #ffff00;
          }
          
          .msg-system .msg-content {
            color: #ffff00;
          }
          
          .msg-tool .msg-type {
            color: #ff00ff;
          }
          
          .msg-tool .msg-prefix {
            color: #ff00ff;
          }
          
          .msg-tool .msg-label {
            color: #ff00ff;
          }
          
          .msg-tool .msg-content {
            color: #ff00ff;
          }
          
          .msg-error .msg-type {
            color: #ff0000;
          }
          
          .msg-error .msg-prefix {
            color: #ff0000;
          }
          
          .msg-error .msg-label {
            color: #ff0000;
          }
          
          .msg-error .msg-content {
            color: #ff0000;
          }
          
          .msg-streaming {
            color: #00aaff;
          }
          
          .msg-streaming .msg-prefix {
            color: #00aaff;
            animation: spin 2s linear infinite;
          }
          
          .msg-streaming .msg-label {
            color: #00aaff;
          }
          
          .thinking-dots {
            display: flex;
            gap: 4px;
            color: #00aaff;
          }
          
          .thinking-dots .dot {
            animation: blink-dot 1.4s infinite;
          }
          
          .thinking-dots .dot:nth-child(2) {
            animation-delay: 0.2s;
          }
          
          .thinking-dots .dot:nth-child(3) {
            animation-delay: 0.4s;
          }
          
          @keyframes blink-dot {
            0%, 20% { opacity: 0.2; }
            40% { opacity: 1; }
            100% { opacity: 0.2; }
          }
          
          .cursor {
            animation: blink 1s infinite;
          }
          
          @keyframes blink {
            0%, 50% { opacity: 1; }
            51%, 100% { opacity: 0; }
          }
          
          .terminal-input {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 16px 20px;
            background: linear-gradient(0deg, #001a0d 0%, #000 100%);
            border-top: 1px solid #00ff41;
          }
          
          .prompt {
            color: #00ff41;
            font-size: 18px;
            font-weight: 700;
          }
          
          .terminal-input input {
            flex: 1;
            background: transparent;
            border: none;
            color: #00ff41;
            font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
            font-size: 14px;
            outline: none;
          }
          
          .terminal-input input::placeholder {
            color: #006622;
          }
          
          .terminal-input input:disabled {
            opacity: 0.5;
          }
          
          .terminal-output::-webkit-scrollbar {
            width: 10px;
          }
          
          .terminal-output::-webkit-scrollbar-track {
            background: #000;
          }
          
          .terminal-output::-webkit-scrollbar-thumb {
            background: #00ff41;
            border-radius: 5px;
          }
          
          .terminal-output::-webkit-scrollbar-thumb:hover {
            background: #00cc33;
          }
        `}</style>
      </div>
    </div>
  )
}
