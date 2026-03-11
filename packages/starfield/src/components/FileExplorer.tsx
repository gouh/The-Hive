import { useState, useEffect } from 'react'

interface FileNode {
  name: string
  path: string
  type: 'file' | 'dir'
  ext?: string
  children?: FileNode[]
  expanded?: boolean
}

interface FileExplorerProps {
  rootPath: string
  onSelectFile?: (path: string) => void
  onClose: () => void
}

function FileTree({ nodes, depth = 0, onSelect }: { nodes: FileNode[]; depth?: number; onSelect: (path: string) => void }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const toggleExpand = (path: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setExpanded(prev => ({ ...prev, [path]: !prev[path] }))
  }

  const handleClick = (node: FileNode) => {
    if (node.type === 'dir') {
      toggleExpand(node.path, { stopPropagation: () => {} } as any)
    } else {
      onSelect(node.path)
    }
  }

  const getIcon = (node: FileNode) => {
    if (node.type === 'dir') return '📁'
    const ext = node.ext?.toLowerCase()
    const icons: Record<string, string> = {
      ts: '📘', tsx: '⚛️', js: '📜', json: '📋',
      md: '📝', css: '🎨', html: '🌐', sh: '💻',
      py: '🐍', go: '🔷', rs: '🦀', vue: '💚',
      svelte: '🧡', jsx: '⚛️'
    }
    return icons[ext || ''] || '📄'
  }

  const getColor = (node: FileNode) => {
    if (node.type === 'dir') return '#6fb3d2'
    const colors: Record<string, string> = {
      ts: '#3178c6', tsx: '#3178c6', js: '#f5de19',
      json: '#f5de19', md: '#519aba', css: '#e683c9',
      html: '#e34c26', sh: '#89e051', py: '#3776ab',
      go: '#00add8', rs: '#dea584', vue: '#42b883'
    }
    return colors[node.ext?.toLowerCase() || ''] || '#888'
  }

  return (
    <div className="file-tree">
      {nodes.map((node) => {
        const isExpanded = expanded[node.path] || depth < 1
        const hasChildren = node.children && node.children.length > 0

        return (
          <div key={node.path}>
            <div
              className={`file-item ${node.type === 'dir' ? 'is-dir' : ''}`}
              style={{ paddingLeft: `${depth * 16 + 8}px` }}
              onClick={() => handleClick(node)}
            >
              <span className="file-icon">
                {node.type === 'dir' && (
                  <span className="chevron">{isExpanded ? '▼' : '▶'}</span>
                )}
                {getIcon(node)}
              </span>
              <span 
                className="file-name"
                style={{ color: getColor(node) }}
              >
                {node.name}
              </span>
            </div>
            
            {node.type === 'dir' && hasChildren && isExpanded && (
              <FileTree
                nodes={node.children!}
                depth={depth + 1}
                onSelect={onSelect}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function FileExplorer({ rootPath, onSelectFile, onClose }: FileExplorerProps) {
  const [files, setFiles] = useState<FileNode[]>([])
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [fileContent, setFileContent] = useState<string>('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Mock file tree - production would fetch from backend
    const mockFiles: FileNode[] = [
      {
        name: 'src',
        path: '/src',
        type: 'dir',
        children: [
          { name: 'index.ts', path: '/src/index.ts', type: 'file', ext: 'ts' },
          { name: 'App.tsx', path: '/src/App.tsx', type: 'file', ext: 'tsx' },
          { name: 'main.tsx', path: '/src/main.tsx', type: 'file', ext: 'tsx' },
          { name: 'vite-env.d.ts', path: '/src/vite-env.d.ts', type: 'file', ext: 'ts' },
          {
            name: 'components',
            path: '/src/components',
            type: 'dir',
            children: [
              { name: 'Button.tsx', path: '/src/components/Button.tsx', type: 'file', ext: 'tsx' },
              { name: 'Modal.tsx', path: '/src/components/Modal.tsx', type: 'file', ext: 'tsx' },
              { name: 'TerminalModal.tsx', path: '/src/components/TerminalModal.tsx', type: 'file', ext: 'tsx' },
              { name: 'AgentCreator.tsx', path: '/src/components/AgentCreator.tsx', type: 'file', ext: 'tsx' },
              { name: 'AreaCreator.tsx', path: '/src/components/AreaCreator.tsx', type: 'file', ext: 'tsx' },
              { name: 'FileExplorer.tsx', path: '/src/components/FileExplorer.tsx', type: 'file', ext: 'tsx' },
            ],
          },
          {
            name: 'scenes',
            path: '/src/scenes',
            type: 'dir',
            children: [
              { name: 'Battlefield.tsx', path: '/src/scenes/Battlefield.tsx', type: 'file', ext: 'tsx' },
              { name: 'Characters.tsx', path: '/src/scenes/Characters.tsx', type: 'file', ext: 'tsx' },
              { name: 'Areas.tsx', path: '/src/scenes/Areas.tsx', type: 'file', ext: 'tsx' },
            ],
          },
          {
            name: 'stores',
            path: '/src/stores',
            type: 'dir',
            children: [
              { name: 'agentStore.ts', path: '/src/stores/agentStore.ts', type: 'file', ext: 'ts' },
              { name: 'areaStore.ts', path: '/src/stores/areaStore.ts', type: 'file', ext: 'ts' },
            ],
          },
          {
            name: 'utils',
            path: '/src/utils',
            type: 'dir',
            children: [
              { name: 'persistence.ts', path: '/src/utils/persistence.ts', type: 'file', ext: 'ts' },
              { name: 'sse-parser.ts', path: '/src/utils/sse-parser.ts', type: 'file', ext: 'ts' },
            ],
          },
        ],
      },
      { name: 'package.json', path: '/package.json', type: 'file', ext: 'json' },
      { name: 'tsconfig.json', path: '/tsconfig.json', type: 'file', ext: 'json' },
      { name: 'vite.config.ts', path: '/vite.config.ts', type: 'file', ext: 'ts' },
      { name: 'README.md', path: '/README.md', type: 'file', ext: 'md' },
      { name: '.gitignore', path: '/.gitignore', type: 'file', ext: '' },
      {
        name: 'backend',
        path: '/backend',
        type: 'dir',
        children: [
          { name: 'index.ts', path: '/backend/index.ts', type: 'file', ext: 'ts' },
          {
            name: 'src',
            path: '/backend/src',
            type: 'dir',
            children: [
              { name: 'index.ts', path: '/backend/src/index.ts', type: 'file', ext: 'ts' },
              {
                name: 'routes',
                path: '/backend/src/routes',
                type: 'dir',
                children: [
                  { name: 'health.ts', path: '/backend/src/routes/health.ts', type: 'file', ext: 'ts' },
                  { name: 'sse.ts', path: '/backend/src/routes/sse.ts', type: 'file', ext: 'ts' },
                  { name: 'files.ts', path: '/backend/src/routes/files.ts', type: 'file', ext: 'ts' },
                ],
              },
              {
                name: 'services',
                path: '/backend/src/services',
                type: 'dir',
                children: [
                  { name: 'files.ts', path: '/backend/src/services/files.ts', type: 'file', ext: 'ts' },
                  { name: 'opencode-server.ts', path: '/backend/src/services/opencode-server.ts', type: 'file', ext: 'ts' },
                ],
              },
            ],
          },
          { name: 'package.json', path: '/backend/package.json', type: 'file', ext: 'json' },
        ],
      },
    ]

    setFiles(mockFiles)
    setIsLoading(false)
  }, [rootPath])

  const handleSelectFile = (path: string) => {
    setSelectedFile(path)
    onSelectFile?.(path)
    
    // Mock file content - production would fetch from backend
    const mockContent = `// ${path}
// Generated content for demo purposes

export function example() {
  console.log('This is a mock file content')
  return { path: '${path}' }
}
`
    setFileContent(mockContent)
  }

  return (
    <div className="vscode-explorer-overlay" onClick={onClose}>
      <div className="vscode-explorer" onClick={(e) => e.stopPropagation()}>
        {/* Activity Bar (leftmost) */}
        <div className="activity-bar">
          <div className="activity-icon active" title="Explorer">📁</div>
          <div className="activity-icon" title="Search">🔍</div>
          <div className="activity-icon" title="Source Control">🌿</div>
          <div className="activity-icon" title="Run">▶️</div>
          <div className="activity-icon" title="Extensions">🧩</div>
        </div>

        {/* Sidebar (File Tree) */}
        <div className="sidebar">
          <div className="sidebar-title">
            <span>EXPLORER</span>
          </div>
          <div className="sidebar-section">
            <div className="section-header">
              <span className="chevron">▼</span>
              <span className="section-name">{rootPath}</span>
            </div>
            {isLoading ? (
              <div className="loading">Loading...</div>
            ) : (
              <FileTree nodes={files} onSelect={handleSelectFile} />
            )}
          </div>
        </div>

        {/* Main Content (File Preview) */}
        <div className="main-content">
          {/* Tabs */}
          <div className="tabs-bar">
            {selectedFile ? (
              <div className="tab active">
                <span className="tab-icon">{selectedFile.endsWith('.tsx') ? '⚛️' : '📄'}</span>
                <span className="tab-name">{selectedFile.split('/').pop()}</span>
                <span className="tab-close">×</span>
              </div>
            ) : (
              <div className="tab inactive">No file open</div>
            )}
          </div>

          {/* Breadcrumb */}
          <div className="breadcrumb">
            {selectedFile ? (
              <>
                <span className="breadcrumb-item">opencode-starfield</span>
                <span className="breadcrumb-separator">›</span>
                {selectedFile.split('/').filter(Boolean).map((part, i) => (
                  <span key={i}>
                    <span className="breadcrumb-separator">›</span>
                    <span className="breadcrumb-item">{part}</span>
                  </span>
                ))}
              </>
            ) : (
              <span className="breadcrumb-empty">Select a file to view</span>
            )}
          </div>

          {/* Editor */}
          <div className="editor">
            {selectedFile ? (
              <pre className="code-editor">
                <code>{fileContent}</code>
              </pre>
            ) : (
              <div className="editor-empty">
                <div className="empty-icon">📄</div>
                <div className="empty-text">No file selected</div>
                <div className="empty-hint">Select a file from the explorer to view its content</div>
              </div>
            )}
          </div>
        </div>

        <style>{`
          .vscode-explorer-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: #0a0a0a;
            z-index: 3000;
            display: flex;
          }
          .vscode-explorer {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            font-family: 'JetBrains Mono', 'Consolas', monospace;
          }
          
          /* Activity Bar */
          .activity-bar {
            width: 48px;
            background: #333333;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding-top: 8px;
          }
          .activity-icon {
            width: 48px;
            height: 48px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            color: #858585;
            cursor: pointer;
            border-left: 2px solid transparent;
            margin-bottom: 4px;
          }
          .activity-icon:hover {
            color: #ffffff;
          }
          .activity-icon.active {
            color: #ffffff;
            border-left-color: #00ff88;
          }
          
          /* Main Layout */
          .vscode-explorer {
            flex: 1;
            display: flex;
            flex-direction: row;
          }
          
          /* Sidebar */
          .sidebar {
            width: 260px;
            min-width: 200px;
            max-width: 400px;
            background: #252526;
            border-right: 1px solid #3c3c3c;
            display: flex;
            flex-direction: column;
          }
          .sidebar-title {
            padding: 8px 16px;
            font-size: 11px;
            font-weight: 600;
            color: #bbbbbb;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .sidebar-section {
            flex: 1;
            overflow-y: auto;
          }
          .section-header {
            display: flex;
            align-items: center;
            padding: 4px 8px;
            font-size: 11px;
            font-weight: 700;
            color: #bbbbbb;
            cursor: pointer;
          }
          .section-header .chevron {
            margin-right: 4px;
            font-size: 10px;
          }
          .section-name {
            color: #e0e0e0;
          }
          
          /* File Tree */
          .file-tree {
            padding: 4px 0;
          }
          .file-item {
            display: flex;
            align-items: center;
            padding: 3px 8px;
            cursor: pointer;
            font-size: 13px;
            color: #cccccc;
          }
          .file-item:hover {
            background: #2a2d2e;
          }
          .file-item.is-dir {
            font-weight: 500;
          }
          .file-icon {
            display: flex;
            align-items: center;
            margin-right: 6px;
            min-width: 16px;
          }
          .file-icon .chevron {
            font-size: 8px;
            color: #858585;
            margin-right: 2px;
            width: 10px;
          }
          .file-name {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          
          /* Main Content */
          .main-content {
            flex: 1;
            display: flex;
            flex-direction: column;
            background: #1e1e1e;
            overflow: hidden;
          }
          
          /* Tabs */
          .tabs-bar {
            display: flex;
            background: #252526;
            overflow-x: auto;
            border-bottom: 1px solid #3c3c3c;
          }
          .tab {
            display: flex;
            align-items: center;
            padding: 8px 12px;
            min-width: 120px;
            max-width: 200px;
            background: #2d2d2d;
            border-right: 1px solid #3c3c3c;
            cursor: pointer;
            font-size: 13px;
            color: #969696;
          }
          .tab.active {
            background: #1e1e1e;
            color: #ffffff;
            border-top: 2px solid #00ff88;
          }
          .tab-icon {
            margin-right: 6px;
            font-size: 14px;
          }
          .tab-name {
            flex: 1;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .tab-close {
            margin-left: 8px;
            font-size: 16px;
            opacity: 0;
          }
          .tab:hover .tab-close {
            opacity: 1;
          }
          
          /* Breadcrumb */
          .breadcrumb {
            display: flex;
            align-items: center;
            padding: 6px 16px;
            background: #1e1e1e;
            border-bottom: 1px solid #3c3c3c;
            font-size: 12px;
            color: #aaaaaa;
          }
          .breadcrumb-item {
            color: #cccccc;
          }
          .breadcrumb-separator {
            margin: 0 4px;
            color: #666;
          }
          .breadcrumb-empty {
            color: #666;
            font-style: italic;
          }
          
          /* Editor */
          .editor {
            flex: 1;
            overflow: auto;
            background: #1e1e1e;
          }
          .code-editor {
            padding: 16px;
            margin: 0;
            font-family: 'JetBrains Mono', 'Consolas', monospace;
            font-size: 14px;
            line-height: 1.6;
            color: #d4d4d4;
            white-space: pre-wrap;
            word-wrap: break-word;
          }
          .editor-empty {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100%;
            color: #666;
          }
          .empty-icon {
            font-size: 64px;
            margin-bottom: 16px;
            opacity: 0.3;
          }
          .empty-text {
            font-size: 16px;
            margin-bottom: 8px;
          }
          .empty-hint {
            font-size: 13px;
            color: #888;
          }
          
          /* Scrollbar */
          .sidebar::-webkit-scrollbar,
          .editor::-webkit-scrollbar {
            width: 10px;
          }
          .sidebar::-webkit-scrollbar-track,
          .editor::-webkit-scrollbar-track {
            background: #252526;
          }
          .sidebar::-webkit-scrollbar-thumb,
          .editor::-webkit-scrollbar-thumb {
            background: #424242;
          }
          .sidebar::-webkit-scrollbar-thumb:hover,
          .editor::-webkit-scrollbar-thumb:hover {
            background: #4f4f4f;
          }
        `}</style>
      </div>
    </div>
  )
}
