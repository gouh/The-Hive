# OpenCode Starfield Frontend

Three.js-based 3D visualization for OpenCode agents.

## Tech Stack

- **Vite** - Build tool
- **React 18** - UI framework
- **Three.js + React Three Fiber** - 3D rendering
- **Zustand** - State management
- **React Query** - Server state

## Commands

```bash
pnpm dev      # Start development server (port 5173)
pnpm build    # Build for production
pnpm preview  # Preview production build
pnpm lint     # Run ESLint
```

## Structure

```
src/
├── api/          # OpenCode API integration
├── components/   # React components (UI + 3D)
├── scenes/       # Three.js scenes
├── stores/       # Zustand stores
├── types/        # TypeScript types
├── utils/        # Utilities
└── App.tsx       # Main app component
```

## Features

- **Battlefield Scene**: 3D battlefield with orbital camera controls
- **Area System**: Create and manage polygon areas on the battlefield
- **Agent System**: Manage agents with characters, personalities, and skills
- **Terminal**: SSE stream from OpenCode server
- **PWA**: Service worker for offline support

## Configuration

Backend API proxy configured in `vite.config.ts`:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5551`
