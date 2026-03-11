# OpenCode Starfield Core

Backend core extraído desde OpenCode Manager. Proporciona las rutas y servicios base para la gestión de repositorios, archivos, y configuración.

## Estructura

```
src/
├── index.ts              # Punto de entrada principal
├── routes/
│   ├── health.ts         # Health check endpoints
│   ├── sse.ts            # Server-Sent Events streaming
│   ├── files.ts          # File operations
│   ├── repos.ts          # Repo management (pendiente)
│   └── settings.ts       # Settings CRUD (pendiente)
├── services/
│   ├── files.ts          # File system operations
│   ├── archive.ts        # ZIP archive creation
│   ├── sse-aggregator.ts # SSE connection aggregation
│   └── file-operations.ts # Low-level file ops
├── utils/
│   ├── logger.ts         # Structured logging
│   ├── error-utils.ts    # Error handling helpers
│   ├── process.ts        # Process spawning
│   ├── crypto.ts         # Crypto utilities
│   ├── git-errors.ts     # Git error parsing
│   ├── ssh-key-manager.ts # SSH key management
│   └── ssh-validation.ts # SSH key validation
└── db/
    └── schema.ts         # Database schema & migrations
```

## Variables de Entorno

```bash
# Server
CORE_PORT=5003
HOST=0.0.0.0

# Database
DATABASE_PATH=.opencode/core.db

# Paths
WORKSPACE_PATH=.opencode
REPOS_PATH=.opencode/repos
OPENCODE_CONFIG=.opencode/repos

# SSE Configuration
SSE_HEARTBEAT_INTERVAL_MS=30000
SSE_RECONNECT_DELAY_MS=1000
SSE_MAX_RECONNECT_DELAY_MS=30000
SSE_IDLE_GRACE_PERIOD_MS=60000

# File Limits
MAX_FILE_SIZE=1048576
MAX_UPLOAD_SIZE=10485760

# Security
ENCRYPTION_SECRET=your-secret-key
TRUSTED_ORIGINS=http://localhost:3000,http://localhost:5173

# Logging
DEBUG=false
LOG_LEVEL=info
```

## API Endpoints

### Health
- `GET /global/health` - Health check

### SSE (Server-Sent Events)
- `GET /global/event/stream?directories=dir1,dir2` - SSE stream
- `POST /global/event/subscribe` - Subscribe to directories
- `POST /global/event/unsubscribe` - Unsubscribe from directories
- `POST /global/event/visibility` - Set client visibility
- `GET /global/event/status` - Connection status

### Files
- `GET /api/files/*` - Get file/folder
- `POST /api/files/*` - Upload file
- `PUT /api/files/*` - Create file/folder
- `DELETE /api/files/*` - Delete file/folder
- `PATCH /api/files/*` - Rename/move/patch file
- `GET /api/files/*/download-zip` - Download as ZIP
- `GET /api/files/*/ignored-paths` - Get ignored paths

### Sessions (Stubs)
- `GET /global/session` - Get session info
- `POST /global/session` - Create session
- `POST /global/session/:id/message` - Send message
- `POST /global/session/:id/prompt_async` - Async prompt
- `POST /global/session/:id/abort` - Abort session

## Uso

```typescript
import { app, server } from '@opencode-starfield/core'

// Iniciar servidor
const { stop } = await server.start()

// O usar la app Hono directamente
export { app, db } from '@opencode-starfield/core'
```

## Dependencias Principales

- **hono** - Web framework
- **bun:sqlite** - Database (Better SQLite3)
- **archiver** - ZIP creation
- **eventsource** - SSE client
- **zod** - Validation (pendiente de añadir)

## Archivos Pendientes de Extraer

- [ ] `routes/repos.ts` - Git operations completas
- [ ] `routes/settings.ts` - Settings CRUD completo
- [ ] `services/repo.ts` - Repo service
- [ ] `services/git/GitService.ts` - Git operations
- [ ] `services/git-auth.ts` - Git authentication
- [ ] `services/settings.ts` - Settings service

## Notas de Adaptación

1. **Puertos configurables**: Todos los puertos se leen desde variables de entorno
2. **Sin dependencias de UI**: Se eliminaron referencias al frontend
3. **Base de datos simplificada**: Schema mínimo funcional
4. **Exports modulares**: Todas las rutas y servicios son exportables
5. **Compatibilidad API OpenCode**: Endpoints base mantenidos
