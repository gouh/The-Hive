# The Hive

Interfaz 3D tipo StarCraft para gestionar agentes AI.

## Arquitectura

Monorepo con 2 paquetes:

- `@the-hive/core` - Backend standalone (Hono + SQLite)
- `@the-hive/queen` - Frontend 3D (Three.js + React)

## Quick Start

### Prerequisites
- Node.js 20+
- Bun (para core)

### Desarrollo

```bash
pnpm install

# Backend core (puerto 5003)
pnpm --filter @the-hive/core dev

# Frontend 3D (puerto 5173)
pnpm --filter @the-hive/queen dev
```

### Build

```bash
pnpm --filter @the-hive/core build
pnpm --filter @the-hive/queen build
```

## Features

- **Battlefield 3D**: Vista RTS orbital con 30 agentes simultáneos
- **Áreas**: Polígonos coloreados en el suelo, cada uno con folder asignado
- **Agentes**: Personalidades (Boss/Subagente/Custom), 15 skills, 25 characters GLB
- **Terminal**: Stream SSE en tiempo real parseado en formato tipo consola
- **PWA**: Instalable, responsive, offline-first

## Controles

- **Cámara**: Drag = rotar, Scroll = zoom, Click derecho = pan
- **Click en agente**: Abre terminal con su sesión
- **Click en área**: Selecciona área, muestra agentes

## API Endpoints

El core expone:
- `GET /global/health` - Health check
- `GET /global/event` - SSE global
- `POST /global/session` - Crear sesión
- `POST /global/session/:id/message` - Enviar mensaje
- `POST /global/session/:id/abort` - Abortar sesión
- `GET /global/session/:id/messages` - Obtener mensajes
- `GET /global/agent/:agentId/sessions` - Sesiones por agente

## Licencia

MIT
