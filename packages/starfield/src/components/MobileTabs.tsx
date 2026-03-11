interface MobileTabsProps {
  activeTab: 'battlefield' | 'terminal' | 'agents'
  onTabChange: (tab: 'battlefield' | 'terminal' | 'agents') => void
}

export function MobileTabs({ activeTab, onTabChange }: MobileTabsProps) {
  return (
    <nav className="tab-navigation">
      <button
        className={`tab-nav-item ${activeTab === 'battlefield' ? 'active' : ''}`}
        onClick={() => onTabChange('battlefield')}
      >
        <span className="tab-nav-icon">⚔️</span>
        <span>Battlefield</span>
      </button>
      <button
        className={`tab-nav-item ${activeTab === 'terminal' ? 'active' : ''}`}
        onClick={() => onTabChange('terminal')}
      >
        <span className="tab-nav-icon">💻</span>
        <span>Terminal</span>
      </button>
      <button
        className={`tab-nav-item ${activeTab === 'agents' ? 'active' : ''}`}
        onClick={() => onTabChange('agents')}
      >
        <span className="tab-nav-icon">🤖</span>
        <span>Agentes</span>
      </button>
    </nav>
  )
}
