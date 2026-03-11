import { MarkdownContent, ToolCallBlock, ThinkingBlock } from './chat/ChatComponents'

interface MessageRendererProps {
  content: string
  type: 'user' | 'agent' | 'system' | 'tool'
}

export function MessageRenderer({ content, type }: MessageRendererProps) {
  // Tool execution - parse and show as ToolCallBlock
  if (type === 'tool') {
    try {
      const toolMatch = content.match(/🔧 (\w+)/)
      const toolName = toolMatch ? toolMatch[1] : 'tool'
      
      // Try to extract input/output
      const inputMatch = content.match(/Input: ({[\s\S]*?})\n/)
      const outputMatch = content.match(/Output: ([\s\S]+)$/)
      
      return (
        <ToolCallBlock
          toolName={toolName}
          input={inputMatch ? JSON.parse(inputMatch[1]) : undefined}
          result={outputMatch ? outputMatch[1].trim() : undefined}
          status="done"
        />
      )
    } catch {
      // Fallback to simple display
      return (
        <div className="text-sm text-green-400 font-mono whitespace-pre-wrap">
          {content}
        </div>
      )
    }
  }

  // System messages - check if it's reasoning/thinking
  if (type === 'system') {
    // Detect reasoning patterns
    if (content.includes('I will') || content.includes('Purpose:') || content.includes('using tool:')) {
      return <ThinkingBlock content={content} defaultOpen={false} />
    }
    
    return (
      <div className="text-sm text-gray-400 font-mono whitespace-pre-wrap">
        {content}
      </div>
    )
  }

  // User messages - simple text
  if (type === 'user') {
    return (
      <div className="text-green-400 whitespace-pre-wrap">
        {content}
      </div>
    )
  }

  // Agent messages - render markdown with new component
  return <MarkdownContent content={content} />
}
