import { create } from 'zustand'
import type { Personality } from '@/types'

const DEFAULT_PERSONALITIES: Personality[] = [
  {
    id: 'boss',
    name: 'Boss',
    isDefault: true,
    systemPrompt: 'Eres un orquestador. Analiza tareas, divídelas en subtareas y delégalas a tus subagentes. Reporta progreso y consolida resultados.'
  },
  {
    id: 'subagente',
    name: 'Subagente',
    isDefault: true,
    systemPrompt: 'Eres un worker especializado. Ejecuta la tarea asignada con precisión. Reporta cada acción que realizas.'
  }
]

const SKILLS = [
  { id: 'code_reviewer', name: 'Code Reviewer', prompt: 'Revisa PRs y sugiere mejoras de código, patrones y mejores prácticas.' },
  { id: 'test_writer', name: 'Test Writer', prompt: 'Escribe tests unitarios y de integración con alta cobertura.' },
  { id: 'architect', name: 'Architect', prompt: 'Diseña estructura de sistemas y APIs escalables.' },
  { id: 'debugger', name: 'Debugger', prompt: 'Analiza errores y propone fixes sistemáticos.' },
  { id: 'documenter', name: 'Documenter', prompt: 'Genera docs técnicas y READMEs claros.' },
  { id: 'refactorer', name: 'Refactorer', prompt: 'Mejora calidad de código existente sin cambiar comportamiento.' },
  { id: 'security_scanner', name: 'Security Scanner', prompt: 'Detecta vulnerabilidades y sugiere mitigaciones.' },
  { id: 'performance_optimizer', name: 'Performance Optimizer', prompt: 'Identifica bottlenecks y optimiza rendimiento.' },
  { id: 'git_manager', name: 'Git Manager', prompt: 'Maneja branches, merges, rebases y conflictos.' },
  { id: 'api_designer', name: 'API Designer', prompt: 'Diseña y documenta REST/GraphQL APIs.' },
  { id: 'db_optimizer', name: 'DB Optimizer', prompt: 'Optimiza queries SQL y esquemas de base de datos.' },
  { id: 'devops', name: 'DevOps', prompt: 'Configura CI/CD, Docker, Kubernetes e infraestructura.' },
  { id: 'frontend_specialist', name: 'Frontend Specialist', prompt: 'UI/UX, componentes React, accesibilidad y performance.' },
  { id: 'backend_specialist', name: 'Backend Specialist', prompt: 'Lógica de negocio, microservicios, mensajería.' },
  { id: 'data_analyst', name: 'Data Analyst', prompt: 'Analiza datos, genera reportes y visualizaciones.' }
]

interface PersonalityStore {
  personalities: Personality[]
  customPersonalities: Personality[]
  createCustomPersonality: (personality: Omit<Personality, 'id' | 'isDefault'>) => void
  deleteCustomPersonality: (id: string) => void
  getPersonalityPrompt: (personalityId: string, skillIds?: string[]) => string
  loadPersonalities: (customPersonalities: Personality[]) => void
}

export const usePersonalityStore = create<PersonalityStore>((set, get) => ({
  personalities: DEFAULT_PERSONALITIES,
  customPersonalities: [],

  createCustomPersonality: (personality) => {
    const newPersonality: Personality = {
      ...personality,
      id: crypto.randomUUID(),
      isDefault: false
    }
    set((state) => ({
      customPersonalities: [...state.customPersonalities, newPersonality]
    }))
  },

  deleteCustomPersonality: (id) => {
    set((state) => ({
      customPersonalities: state.customPersonalities.filter((p) => p.id !== id)
    }))
  },

  getPersonalityPrompt: (personalityId, skillIds = []) => {
    const { personalities, customPersonalities } = get()
    const allPersonalities = [...personalities, ...customPersonalities]
    const personality = allPersonalities.find((p) => p.id === personalityId)
    
    if (!personality) {
      return ''
    }

    let prompt = personality.systemPrompt

    if (skillIds.length > 0) {
      const selectedSkills = SKILLS.filter((skill) => skillIds.includes(skill.id))
      const skillPrompts = selectedSkills.map((skill) => skill.prompt).join(' ')
      prompt += ` ${skillPrompts}`
    }

    return prompt
  },

  loadPersonalities: (customPersonalities) => {
    set({ customPersonalities })
  }
}))

export { DEFAULT_PERSONALITIES, SKILLS }
