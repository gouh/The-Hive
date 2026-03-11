interface SetupScreenProps {
  onRetry: () => void
  onManualConfig: () => void
  onSkip?: () => void
  isChecking: boolean
}

export function SetupScreen({ onRetry, onManualConfig, onSkip, isChecking }: SetupScreenProps) {
  return (
    <div className="setup-screen">
      <h2>OpenCode no detectado</h2>
      <p>
        Para usar OpenCode Starfield, necesitas tener OpenCode instalado y configurado en tu sistema.
      </p>

      <div className="setup-instructions">
        <h3>Instrucciones de instalación</h3>
        <ol>
          <li>
            Instalar OpenCode:
            <br />
            <code>npm i -g opencode</code>
          </li>
          <li>
            Configurar OpenCode:
            <br />
            <code>opencode config init</code>
          </li>
          <li>
            Iniciar el servidor OpenCode:
            <br />
            <code>opencode serve --port 5551</code>
          </li>
        </ol>
      </div>

      <div className="setup-actions">
        <button
          className="setup-btn setup-btn-primary"
          onClick={onRetry}
          disabled={isChecking}
        >
          {isChecking ? 'Verificando...' : 'Reintentar detección'}
        </button>
        {onSkip && (
          <button
            className="setup-btn setup-btn-secondary"
            onClick={onSkip}
          >
            Modo Demo (sin OpenCode)
          </button>
        )}
        <button
          className="setup-btn setup-btn-secondary"
          onClick={onManualConfig}
        >
          Documentación
        </button>
      </div>
    </div>
  )
}
