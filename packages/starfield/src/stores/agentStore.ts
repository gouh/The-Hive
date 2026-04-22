import { create } from 'zustand'
import type { Agent, CustomPersonality } from '@/types'
import { fetchAgents, createAgentAPI, updateAgentAPI, deleteAgentAPI } from '@/api/opencode'

const BACKEND_URL = 'http://localhost:5003'

interface AgentStore {
  agents: Agent[]
  customPersonalities: CustomPersonality[]
  selectedAgentId: string | null
  selectedAreaAgentId: string | null
  hydrate: () => Promise<void>
  createAgent: (agent: Omit<Agent, 'id' | 'status'>) => void
  updateAgent: (id: string, updates: Partial<Agent>) => void
  deleteAgent: (id: string) => void
  setAgentStatus: (id: string, status: Agent['status']) => void
  setAgentSession: (id: string, sessionId: string | null) => void
  setSelectedAgent: (id: string | null) => void
  setSelectedAreaAgent: (id: string | null) => void
  addCustomPersonality: (personality: CustomPersonality) => void
  updateCustomPersonality: (id: string, personality: Partial<CustomPersonality>) => void
  deleteCustomPersonality: (id: string) => void
  loadState: (agents: Agent[], personalities: CustomPersonality[]) => void
  syncWithOpenCode: (baseURL: string) => Promise<void>
}

export const useAgentStore = create<AgentStore>((set, get) => ({
  agents: [],
  customPersonalities: [],
  selectedAgentId: null,
  selectedAreaAgentId: null,

  hydrate: async () => {
    // Load personalities from localStorage (still client-only)
    try {
      const storedPersonalities = localStorage.getItem('opencode-starfield-personalities')
      if (storedPersonalities) {
        set({ customPersonalities: JSON.parse(storedPersonalities) })
      }
    } catch (e) {
      console.error('Failed to hydrate personalities:', e)
    }

    // Load agents from backend
    try {
      const agents = await fetchAgents(BACKEND_URL)
      // Always reset status to idle on load — backend is source of truth
      set({ agents: agents.map(a => ({ ...a, status: 'idle' as const })) })
    } catch (e) {
      console.error('Failed to fetch agents from backend, falling back to localStorage:', e)
      try {
        const stored = localStorage.getItem('opencode-starfield-agents')
        if (stored) set({ agents: JSON.parse(stored) })
      } catch {}
    }
  },

  createAgent: (agent) => {
    // Optimistic update
    const tempId = crypto.randomUUID()
    const newAgent: Agent = { ...agent, id: tempId, status: 'idle' }
    set((state) => ({ agents: [...state.agents, newAgent] }))

    // Persist to backend
    createAgentAPI(BACKEND_URL, agent)
      .then((saved) => {
        set((state) => ({
          agents: state.agents.map(a => a.id === tempId ? saved : a)
        }))
      })
      .catch((e) => {
        console.error('Failed to create agent on backend:', e)
        // Keep local version as fallback
        try { localStorage.setItem('opencode-starfield-agents', JSON.stringify(get().agents)) } catch {}
      })
  },

  updateAgent: (id, updates) => {
    // Optimistic update
    set((state) => ({
      agents: state.agents.map(a => a.id === id ? { ...a, ...updates } : a)
    }))

    // Persist to backend
    updateAgentAPI(BACKEND_URL, id, updates).catch((e) => {
      console.error('Failed to update agent on backend:', e)
    })
  },

  deleteAgent: (id) => {
    set((state) => ({ agents: state.agents.filter(a => a.id !== id) }))

    deleteAgentAPI(BACKEND_URL, id).catch((e) => {
      console.error('Failed to delete agent on backend:', e)
    })
  },

  setAgentStatus: (id, status) => {
    set((state) => ({
      agents: state.agents.map(a => a.id === id ? { ...a, status } : a)
    }))
  },

  setAgentSession: (id, sessionId) => {
    set((state) => ({
      agents: state.agents.map(a => a.id === id ? { ...a, sessionId } : a)
    }))
  },

  setSelectedAgent: (id) => set({ selectedAgentId: id }),
  setSelectedAreaAgent: (id) => set({ selectedAreaAgentId: id }),

  addCustomPersonality: (personality) => {
    set((state) => {
      const updated = [...state.customPersonalities, personality]
      try { localStorage.setItem('opencode-starfield-personalities', JSON.stringify(updated)) } catch {}
      return { customPersonalities: updated }
    })
  },

  updateCustomPersonality: (id, updates) => {
    set((state) => {
      const updated = state.customPersonalities.map(p => p.id === id ? { ...p, ...updates } : p)
      try { localStorage.setItem('opencode-starfield-personalities', JSON.stringify(updated)) } catch {}
      return { customPersonalities: updated }
    })
  },

  deleteCustomPersonality: (id) => {
    set((state) => {
      const updated = state.customPersonalities.filter(p => p.id !== id)
      try { localStorage.setItem('opencode-starfield-personalities', JSON.stringify(updated)) } catch {}
      return { customPersonalities: updated }
    })
  },

  loadState: (agents, customPersonalities) => {
    set({ agents, customPersonalities })
  },

  syncWithOpenCode: async () => {
    try {
      const agents = await fetchAgents(BACKEND_URL)
      set({ agents })
    } catch (error) {
      console.error('Failed to sync agents:', error)
    }
  }
}))
