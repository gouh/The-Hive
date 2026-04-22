import { cpSync, mkdirSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { homedir } from 'os'
import { fileURLToPath } from 'url'
import { logger } from '../utils/logger'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/**
 * Resolves the project root directory (where configs/ lives).
 * Works regardless of where the server is started from.
 */
function findProjectRoot(): string {
  let dir = __dirname
  for (let i = 0; i < 10; i++) {
    if (existsSync(join(dir, 'configs', 'kiro'))) return dir
    dir = join(dir, '..')
  }
  // Fallback: use CWD
  return process.cwd()
}

const PROJECT_ROOT = findProjectRoot()
const KIRO_HOME = join(homedir(), '.kiro')

export function getProjectRoot(): string {
  return PROJECT_ROOT
}

export function getKiroHome(): string {
  return KIRO_HOME
}

export function getProjectConfigsDir(): string {
  return join(PROJECT_ROOT, 'configs', 'kiro')
}

export function getProjectSkillsDir(): string {
  return join(PROJECT_ROOT, 'configs', 'kiro', 'skills')
}

export function getProjectAgentTemplatesDir(): string {
  return join(PROJECT_ROOT, 'configs', 'kiro', 'agents')
}

/**
 * Syncs project configs (skills, agent templates) to ~/.kiro/ so Kiro CLI can find them.
 * Called once on server startup.
 */
export function bootstrapKiroConfigs(): void {
  const srcSkills = getProjectSkillsDir()
  const destSkills = join(KIRO_HOME, 'skills')

  // Sync skills
  if (existsSync(srcSkills)) {
    mkdirSync(destSkills, { recursive: true })
    cpSync(srcSkills, destSkills, { recursive: true, force: true })
    logger.info(`[Bootstrap] Synced skills to ${destSkills}`)
  }

  // Ensure agents dir exists
  mkdirSync(join(KIRO_HOME, 'agents'), { recursive: true })
  mkdirSync(join(KIRO_HOME, 'settings'), { recursive: true })

  logger.info(`[Bootstrap] Kiro home ready at ${KIRO_HOME}`)
}
