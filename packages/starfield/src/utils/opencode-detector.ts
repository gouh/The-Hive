import type { OpenCodeConfig } from '@/types'

export async function detectOpenCodeConfig(baseURL: string): Promise<boolean> {
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 3000)
    
    // Try our core backend first (/global/health), then OpenCode (/api/health)
    const endpoints = [
      `${baseURL}/global/health`,
      `${baseURL}/api/health`,
      'http://localhost:5003/global/health'
    ]
    
    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint, {
          method: 'GET',
          signal: controller.signal
        })
        
        if (response.ok) {
          clearTimeout(timeoutId)
          return true
        }
      } catch {
        // Try next endpoint
      }
    }
    
    clearTimeout(timeoutId)
    return false
  } catch {
    return false
  }
}

export async function checkOpenCodeHealth(baseURL: string): Promise<{ status: 'healthy' | 'unhealthy'; version?: string }> {
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 3000)
    
    const endpoints = [
      `${baseURL}/global/health`,
      `${baseURL}/api/health`,
      'http://localhost:5003/global/health'
    ]
    
    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint, {
          method: 'GET',
          signal: controller.signal
        })
        
        clearTimeout(timeoutId)
        
        if (!response.ok) {
          continue
        }
        
        const data = await response.json()
        return {
          status: data.status || 'healthy',
          version: data.version
        }
      } catch {
        // Try next endpoint
      }
    }
    
    clearTimeout(timeoutId)
    return { status: 'unhealthy' }
  } catch {
    return { status: 'unhealthy' }
  }
}

export async function loadOpenCodeConfig(baseURL: string): Promise<OpenCodeConfig | null> {
  try {
    const [sessionsResponse, healthResponse] = await Promise.all([
      fetch(`${baseURL}/api/session`),
      fetch(`${baseURL}/api/health`)
    ])
    
    if (!sessionsResponse.ok || !healthResponse.ok) {
      return null
    }
    
    const sessions = await sessionsResponse.json()
    await healthResponse.json()
    
    return {
      configPath: '',
      models: [],
      providers: {},
      sessions: sessions || []
    }
  } catch {
    return null
  }
}
