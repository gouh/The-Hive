import { create } from 'zustand'
import type { Session } from '@/types'

interface SessionStore {
  sessions: Session[]
  activeSessionId: string | null
  setSessions: (sessions: Session[]) => void
  setActiveSession: (id: string | null) => void
  addSession: (session: Session) => void
  removeSession: (id: string) => void
}

export const useSessionStore = create<SessionStore>((set) => ({
  sessions: [],
  activeSessionId: null,

  setSessions: (sessions) => {
    set({ sessions })
  },

  setActiveSession: (id) => {
    set({ activeSessionId: id })
  },

  addSession: (session) => {
    set((state) => ({ sessions: [...state.sessions, session] }))
  },

  removeSession: (id) => {
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== id)
    }))
  }
}))
