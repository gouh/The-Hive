import { create } from 'zustand'
import type { Area } from '@/types'

interface AreaStore {
  areas: Area[]
  selectedAreaId: string | null
  createArea: (area: Omit<Area, 'id'>) => void
  updateArea: (id: string, area: Partial<Area>) => void
  deleteArea: (id: string) => void
  setSelectedArea: (id: string | null) => void
  loadAreas: (areas: Area[]) => void
  hydrate: () => void
}

export const useAreaStore = create<AreaStore>((set, get) => ({
  areas: [],
  selectedAreaId: null,

  createArea: (area) => {
    const newArea: Area = {
      ...area,
      id: crypto.randomUUID()
    }
    set((state) => {
      const newAreas = [...state.areas, newArea]
      // Auto-save to localStorage
      try {
        localStorage.setItem('opencode-starfield-areas', JSON.stringify(newAreas))
      } catch (e) {
        console.error('Failed to save areas:', e)
      }
      return { areas: newAreas }
    })
  },

  updateArea: (id, updates) => {
    set((state) => {
      const newAreas = state.areas.map((area) =>
        area.id === id ? { ...area, ...updates } : area
      )
      try {
        localStorage.setItem('opencode-starfield-areas', JSON.stringify(newAreas))
      } catch (e) {
        console.error('Failed to save areas:', e)
      }
      return { areas: newAreas }
    })
  },

  deleteArea: (id) => {
    set((state) => {
      const newAreas = state.areas.filter((area) => area.id !== id)
      try {
        localStorage.setItem('opencode-starfield-areas', JSON.stringify(newAreas))
      } catch (e) {
        console.error('Failed to save areas:', e)
      }
      return { areas: newAreas }
    })
  },

  setSelectedArea: (id) => {
    set({ selectedAreaId: id })
  },

  loadAreas: (areas) => {
    set({ areas })
  },

  // Auto-load from localStorage on init
  hydrate: () => {
    try {
      const stored = localStorage.getItem('opencode-starfield-areas')
      if (stored) {
        const areas = JSON.parse(stored)
        set({ areas })
      }
    } catch (e) {
      console.error('Failed to hydrate areas:', e)
    }
  }
}))
