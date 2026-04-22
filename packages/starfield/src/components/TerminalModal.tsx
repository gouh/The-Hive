import { useState, useEffect, useRef, useCallback } from 'react'
import React from 'react'
import { io } from 'socket.io-client'
import { useAgentStore } from '@/stores/agentStore'
import ReactMarkdown from 'react-markdown'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import remarkGfm from 'remark-gfm'
import { 
  Bot, Settings, AlertCircle, Info, Trash2, X, Copy, Check
} from 'lucide-react'
import './terminal-chat.css'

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

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button className="copy-btn" onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  )
}

// File extensions to language map
const EXT_LANG: Record<string, string> = {
  ts: 'typescript', tsx: 'tsx', js: 'javascript', jsx: 'jsx', py: 'python',
  rs: 'rust', go: 'go', java: 'java', rb: 'ruby', sh: 'bash', bash: 'bash',
  css: 'css', html: 'html', json: 'json', yaml: 'yaml', yml: 'yaml',
  md: 'markdown', sql: 'sql', xml: 'xml', toml: 'toml', dockerfile: 'dockerfile',
}

function prepareMarkdown(text: string): string {
  // If already has markdown code blocks, return as-is
  if (text.includes('```')) return text

  const lines = text.split('\n')
  const result: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Detect "Reading file: path" followed by file content
    const fileMatch = line.match(/^.*(?:Reading file|read.*from)\s*[:.]?\s*(\S+\.\w+)/i)
    if (fileMatch) {
      result.push(line)
      i++
      // Skip status lines like "✓ Successfully read..."
      while (i < lines.length && /^[\s]*[✓✗⠋]/.test(lines[i])) {
        result.push(lines[i])
        i++
      }
      // Collect indented or code-like lines as a code block
      const ext = fileMatch[1].split('.').pop()?.toLowerCase() || ''
      const lang = EXT_LANG[ext] || ''
      const codeLines: string[] = []
      while (i < lines.length && lines[i].trim() !== '' && !lines[i].match(/^[A-Z>]/)) {
        codeLines.push(lines[i])
        i++
      }
      if (codeLines.length > 0) {
        result.push(`\`\`\`${lang}`)
        result.push(...codeLines)
        result.push('```')
      }
      continue
    }

    // Detect blocks that look like code (indented 2+ spaces consistently, or has code patterns)
    if (i + 2 < lines.length && /^  \S/.test(line) && /^  \S/.test(lines[i + 1])) {
      const codeLines: string[] = []
      while (i < lines.length && (/^  /.test(lines[i]) || lines[i].trim() === '')) {
        codeLines.push(lines[i])
        i++
      }
      // Only wrap if it looks like code (has brackets, semicolons, imports, etc)
      const joined = codeLines.join('\n')
      if (/[{};=]|import |export |function |const |let |var |def |class /.test(joined)) {
        result.push('```')
        result.push(...codeLines)
        result.push('```')
      } else {
        result.push(...codeLines)
      }
      continue
    }

    result.push(line)
    i++
  }

  return result.join('\n')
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
      
      // First, try to find existing sessions for this agent from the backend
      try {
        const sessionsRes = await fetch(`${CORE_BACKEND_URL}/global/agent/${agentId}/sessions`)
        if (sessionsRes.ok) {
          const sessions = await sessionsRes.json()
          if (sessions.length > 0) {
            const latestSession = sessions[0]
            setSessionId(latestSession.id)
            setIsConnected(true)
            updateAgent(agentId, { sessionId: latestSession.id })
            setIsLoading(false)
            return
          }
        }
      } catch (e) {
        console.error('Failed to fetch existing sessions:', e)
      }

      // Check if agent already has a session in memory
      if (agent?.sessionId) {
        setSessionId(agent.sessionId)
        setIsConnected(true)
        setIsLoading(false)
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
      // Reset agent status to idle when stream ends
      if (agentId) {
        useAgentStore.getState().setAgentStatus(agentId, 'idle')
      }
    }

    const handleConnect = () => {
      console.log('[TerminalModal] Socket connected, requesting history for:', sessionId)
      setIsConnected(true)
      socket.emit('get_history', { sessionId })
    }

    const handleMessage = (msg: any) => {
      console.log('[TerminalModal] Received message:', msg.type, 'historyLoaded:', historyLoadedRef.current)
      
      if (msg.type === 'agent.status' && msg.agentId === agentId && msg.status === 'idle') {
        setIsStreaming(false)
        useAgentStore.getState().setAgentStatus(agentId, 'idle')
      } else if (msg.type === 'session.message' && msg.sessionId === sessionId) {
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

        // Also load delegated tasks for this agent
        fetch(`${CORE_BACKEND_URL}/global/agents/${agentId}/tasks`)
          .then(r => r.ok ? r.json() : [])
          .then((tasks: any[]) => {
            const taskMsgs = tasks
              .filter(t => t.status === 'completed' || t.status === 'running')
              .map(t => ({
                id: `task-${t.id}`,
                type: 'system' as const,
                content: `📋 [From Boss] ${t.title} — ${t.status}${t.output ? '\n' + t.output.substring(0, 500) : ''}`,
                timestamp: t.createdAt
              }))
            if (taskMsgs.length > 0) {
              setMessages(prev => [...taskMsgs, ...prev].sort((a, b) => a.timestamp - b.timestamp))
            }
          })
          .catch(() => {})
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
    useAgentStore.getState().setAgentStatus(agentId, 'working')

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
              {messages.map((msg) => {
                const content = msg.content || ''
                
                // Pure tool/process output → collapse to single line
                const isToolOutput = /^(Running tool |Reading file:|.*\(using tool:.*Completed|.*✓ Successfully|.*from mcp server:)/.test(content.trim())
                const isMetaNoise = /^> (Let me|Entendido|Understood)/.test(content.trim()) && content.length < 120
                const isSubagentResult = content.includes('[From Boss]') || content.includes('📋')

                if (isToolOutput || isMetaNoise) {
                  return (
                    <div key={msg.id} className="msg-process-line">
                      <Settings size={11} />
                      <span>{content.split('\n')[0].replace(/\(.*?\)/g, '').substring(0, 90).trim()}</span>
                    </div>
                  )
                }

                return (
                <div key={msg.id} className={`msg-wrap msg-wrap-${msg.type} ${isSubagentResult ? 'msg-sub' : ''}`}>
                  {msg.type === 'user' ? (
                    <div className="bubble-user">
                      <div className="bubble-text">{content}</div>
                      <div className="bubble-time">{new Date(msg.timestamp).toLocaleTimeString()}</div>
                    </div>
                  ) : msg.type === 'agent' ? (
                    <div className={`card ${isSubagentResult ? 'card-sub' : ''}`}>
                      <div className="card-accent" />
                      <div className="card-head">
                        <Bot size={16} />
                        <span className="card-label">{isSubagentResult ? 'SUBAGENT' : 'ASSISTANT'}</span>
                        <span className="card-time">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div className="card-md">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            code({ className, children, ...props }) {
                              const match = /language-(\w+)/.exec(className || '')
                              const code = String(children).replace(/\n$/, '')
                              const isBlock = code.includes('\n') || code.length > 80
                              if (match || isBlock) {
                                const lang = match?.[1] || 'text'
                                return (
                                  <div className="codeblock">
                                    <div className="codeblock-bar">
                                      <span>{lang}</span>
                                      <CopyButton text={code} />
                                    </div>
                                    <SyntaxHighlighter
                                      style={oneDark}
                                      language={lang}
                                      PreTag="div"
                                      customStyle={{ margin: 0, borderRadius: '0 0 8px 8px', fontSize: '12.5px', padding: '12px' }}
                                    >{code}</SyntaxHighlighter>
                                  </div>
                                )
                              }
                              return <code className="icode" {...props}>{children}</code>
                            },
                            table({ children }) { return <div className="tbl-wrap"><table>{children}</table></div> }
                          }}
                        >{prepareMarkdown(content)}</ReactMarkdown>
                      </div>
                    </div>
                  ) : (
                    <div className={`msg-sys msg-${msg.type}`}>
                      {msg.type === 'error' ? <AlertCircle size={13} /> : <Info size={13} />}
                      <span>{content}</span>
                    </div>
                  )}
                </div>
                )
              })}
              {isStreaming && (
                <div className="streaming-indicator">
                  <div className="pulse-ring" />
                  <span>Processing...</span>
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

      </div>
    </div>
  )
}
