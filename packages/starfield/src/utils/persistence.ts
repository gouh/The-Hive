import type { PersistedState } from '@/types'

const STATE_KEY = 'opencode-starfield-state'

export async function loadState(): Promise<PersistedState> {
  try {
    const stored = localStorage.getItem(STATE_KEY)
    if (stored) {
      return JSON.parse(stored) as PersistedState
    }
  } catch (error) {
    console.error('Failed to load state:', error)
  }
  
  return {
    areas: [],
    agents: [],
    customPersonalities: []
  }
}

export async function saveState(state: PersistedState): Promise<void> {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state, null, 2))
  } catch (error) {
    console.error('Failed to save state:', error)
    throw error
  }
}
