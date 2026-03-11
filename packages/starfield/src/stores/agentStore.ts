import { create } from 'zustand'
import type { Agent, CustomPersonality } from '@/types'
import { getSessions } from '@/api/opencode'

interface AgentStore {
  agents: Agent[]
  customPersonalities: CustomPersonality[]
  selectedAgentId: string | null
  selectedAreaAgentId: string | null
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

  createAgent: (agent) => {
    const newAgent: Agent = {
      ...agent,
      id: crypto.randomUUID(),
      status: 'idle'
    }
    set((state) => {
      const newAgents = [...state.agents, newAgent]
      try {
        localStorage.setItem('opencode-starfield-agents', JSON.stringify(newAgents))
      } catch (e) {
        console.error('Failed to save agents:', e)
      }
      return { agents: newAgents }
    })
  },

  updateAgent: (id, updates) => {
    set((state) => {
      const newAgents = state.agents.map((agent) =>
        agent.id === id ? { ...agent, ...updates } : agent
      )
      try {
        localStorage.setItem('opencode-starfield-agents', JSON.stringify(newAgents))
      } catch (e) {
        console.error('Failed to save agents:', e)
      }
      return { agents: newAgents }
    })
  },

  deleteAgent: (id) => {
    set((state) => {
      const newAgents = state.agents.filter((agent) => agent.id !== id)
      try {
        localStorage.setItem('opencode-starfield-agents', JSON.stringify(newAgents))
      } catch (e) {
        console.error('Failed to save agents:', e)
      }
      return { agents: newAgents }
    })
  },

  setAgentStatus: (id, status) => {
    set((state) => ({
      agents: state.agents.map((agent) =>
        agent.id === id ? { ...agent, status } : agent
      )
    }))
  },

  setAgentSession: (id, sessionId) => {
    set((state) => ({
      agents: state.agents.map((agent) =>
        agent.id === id ? { ...agent, sessionId } : agent
      )
    }))
  },

  setSelectedAgent: (id) => {
    set({ selectedAgentId: id })
  },

  setSelectedAreaAgent: (id) => {
    set({ selectedAreaAgentId: id })
  },

  addCustomPersonality: (personality) => {
    set((state) => ({
      customPersonalities: [...state.customPersonalities, personality]
    }))
  },

  updateCustomPersonality: (id, updates) => {
    set((state) => ({
      customPersonalities: state.customPersonalities.map((p) =>
        p.id === id ? { ...p, ...updates } : p
      )
    }))
  },

  deleteCustomPersonality: (id) => {
    set((state) => ({
      customPersonalities: state.customPersonalities.filter((p) => p.id !== id)
    }))
  },

  loadState: (agents, customPersonalities) => {
    set({ agents, customPersonalities })
  },

  hydrate: () => {
    try {
      const storedAgents = localStorage.getItem('opencode-starfield-agents')
      const storedPersonalities = localStorage.getItem('opencode-starfield-personalities')
      
      if (storedAgents) {
        const agents = JSON.parse(storedAgents)
        set({ agents })
      }
      if (storedPersonalities) {
        const customPersonalities = JSON.parse(storedPersonalities)
        set({ customPersonalities })
      }
    } catch (e) {
      console.error('Failed to hydrate agent store:', e)
    }
  },

  syncWithOpenCode: async (baseURL: string) => {
    try {
      const sessions = await getSessions(baseURL)
      const { agents } = get()
      
      const updatedAgents = agents.map((agent) => {
        const matchingSession = sessions.find(
          (session) => session.directory === agent.directory
        )
        
        if (matchingSession) {
          return {
            ...agent,
            sessionId: matchingSession.id,
            status: 'idle' as const
          }
        }
        
        return agent
      })
      
      set({ agents: updatedAgents })
    } catch (error) {
      console.error('Failed to sync with OpenCode:', error)
    }
  }
}))
