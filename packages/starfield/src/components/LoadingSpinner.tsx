export function LoadingSpinner() {
  return (
    <div className="loading-container">
      <div className="loading-spinner" />
    </div>
  )
}

export function TerminalSkeleton() {
  return (
    <div style={{ padding: '16px' }}>
      <div className="skeleton skeleton-title" style={{ width: '60%' }} />
      <div className="skeleton skeleton-line" style={{ width: '80%' }} />
      <div className="skeleton skeleton-line" style={{ width: '70%' }} />
      <div className="skeleton skeleton-line" style={{ width: '90%' }} />
      <div className="skeleton skeleton-line" style={{ width: '50%' }} />
    </div>
  )
}

export function AgentListSkeleton() {
  return (
    <div style={{ padding: '8px' }}>
      {[1, 2, 3, 4].map((i) => (
        <div key={i} style={{ marginBottom: '12px' }}>
          <div className="skeleton skeleton-line" style={{ height: '40px' }} />
        </div>
      ))}
    </div>
  )
}
