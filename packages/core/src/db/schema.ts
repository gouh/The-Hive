import Database from 'better-sqlite3'
import { logger } from '../utils/logger'
import { mkdirSync } from 'fs'
import { dirname } from 'path'

interface Migration {
  version: number
  name: string
  up(db: Database.Database): void
  down(db: Database.Database): void
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'base-schema',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS repos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          repo_url TEXT,
          local_path TEXT NOT NULL,
          branch TEXT,
          default_branch TEXT,
          clone_status TEXT NOT NULL,
          cloned_at INTEGER NOT NULL,
          last_pulled INTEGER,
          is_worktree BOOLEAN DEFAULT FALSE,
          is_local BOOLEAN DEFAULT FALSE
        )
      `)

      db.exec('CREATE INDEX IF NOT EXISTS idx_repo_clone_status ON repos(clone_status)')

      db.exec(`
        CREATE TABLE IF NOT EXISTS user_preferences (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL DEFAULT 'default',
          preferences TEXT NOT NULL,
          updated_at INTEGER NOT NULL,
          UNIQUE(user_id)
        )
      `)

      db.exec('CREATE INDEX IF NOT EXISTS idx_user_id ON user_preferences(user_id)')
    },
    down(db) {
      db.exec('DROP TABLE IF EXISTS user_preferences')
      db.exec('DROP TABLE IF EXISTS repos')
    },
  },
  {
    version: 2,
    name: 'agent-sessions',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS agent_sessions (
          id TEXT PRIMARY KEY,
          agent_id TEXT NOT NULL,
          directory TEXT NOT NULL,
          title TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'idle',
          provider TEXT NOT NULL DEFAULT 'kiro',
          provider_session_id TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `)

      db.exec('CREATE INDEX IF NOT EXISTS idx_agent_sessions_agent ON agent_sessions(agent_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_agent_sessions_status ON agent_sessions(status)')

      db.exec(`
        CREATE TABLE IF NOT EXISTS session_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id TEXT NOT NULL,
          type TEXT NOT NULL,
          content TEXT NOT NULL,
          timestamp INTEGER NOT NULL,
          metadata TEXT,
          FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE CASCADE
        )
      `)

      db.exec('CREATE INDEX IF NOT EXISTS idx_session_messages_session ON session_messages(session_id, timestamp)')
    },
    down(db) {
      db.exec('DROP TABLE IF EXISTS session_messages')
      db.exec('DROP TABLE IF EXISTS agent_sessions')
    },
  },
  {
    version: 3,
    name: 'session-creation-params',
    up(db) {
      db.exec(`ALTER TABLE agent_sessions ADD COLUMN skills TEXT`)
      db.exec(`ALTER TABLE agent_sessions ADD COLUMN personality TEXT`)
      db.exec(`ALTER TABLE agent_sessions ADD COLUMN initial_prompt TEXT`)
    },
    down(db) {
      // SQLite doesn't support DROP COLUMN in older versions
    },
  },
  {
    version: 4,
    name: 'persistent-agents',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS agents (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          emoji TEXT DEFAULT '🤖',
          personality TEXT NOT NULL DEFAULT 'custom',
          character TEXT DEFAULT 'character_11',
          area_id TEXT,
          directory TEXT,
          parent_id TEXT,
          position_x REAL DEFAULT 0,
          position_z REAL DEFAULT 0,
          status TEXT DEFAULT 'idle',
          system_prompt TEXT,
          skills TEXT,
          config TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          FOREIGN KEY (parent_id) REFERENCES agents(id) ON DELETE SET NULL
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_agents_area ON agents(area_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_agents_parent ON agents(parent_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_agents_status ON agents(status)')
    },
    down(db) {
      db.exec('DROP TABLE IF EXISTS agents')
    },
  },
  {
    version: 5,
    name: 'agent-memory',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS agent_memory (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          agent_id TEXT NOT NULL,
          type TEXT NOT NULL,
          content TEXT NOT NULL,
          source_session TEXT,
          relevance REAL DEFAULT 1.0,
          created_at INTEGER NOT NULL,
          FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_agent_memory_agent ON agent_memory(agent_id, relevance DESC)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_agent_memory_type ON agent_memory(agent_id, type)')
    },
    down(db) {
      db.exec('DROP TABLE IF EXISTS agent_memory')
    },
  },
  {
    version: 6,
    name: 'task-queue',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          parent_task_id TEXT,
          orchestration_id TEXT,
          assigned_agent_id TEXT,
          created_by_agent_id TEXT,
          title TEXT NOT NULL,
          description TEXT,
          priority INTEGER DEFAULT 5,
          status TEXT DEFAULT 'pending',
          dependencies TEXT,
          input_context TEXT,
          output TEXT,
          error TEXT,
          retry_count INTEGER DEFAULT 0,
          max_retries INTEGER DEFAULT 3,
          created_at INTEGER NOT NULL,
          started_at INTEGER,
          completed_at INTEGER,
          FOREIGN KEY (assigned_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
          FOREIGN KEY (parent_task_id) REFERENCES tasks(id) ON DELETE CASCADE
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status, priority)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_agent ON tasks(assigned_agent_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_orchestration ON tasks(orchestration_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_task_id)')
    },
    down(db) {
      db.exec('DROP TABLE IF EXISTS tasks')
    },
  },
]

function ensureMigrationsTable(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    )
  `)
}

function getAppliedVersions(db: Database.Database): Set<number> {
  const rows = db.prepare('SELECT version FROM schema_migrations ORDER BY version').all() as { version: number }[]
  return new Set(rows.map(r => r.version))
}

function markApplied(db: Database.Database, migration: Migration): void {
  db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
    .run(migration.version, migration.name, Date.now())
}

export function initializeDatabase(dbPath: string = './data/starfield.db'): Database.Database {
  mkdirSync(dirname(dbPath), { recursive: true })
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')

  ensureMigrationsTable(db)

  const applied = getAppliedVersions(db)
  const sorted = [...migrations].sort((a, b) => a.version - b.version)
  const pending = sorted.filter(m => !applied.has(m.version))

  if (pending.length === 0) {
    logger.info('Database schema is up to date')
  } else {
    logger.info(`Running ${pending.length} pending migration(s)`)

    for (const migration of pending) {
      logger.info(`Applying migration ${migration.version}: ${migration.name}`)
      db.exec('BEGIN TRANSACTION')
      try {
        migration.up(db)
        markApplied(db, migration)
        db.exec('COMMIT')
        logger.info(`Migration ${migration.version} applied successfully`)
      } catch (error) {
        db.exec('ROLLBACK')
        logger.error(`Migration ${migration.version} failed:`, error)
        throw error
      }
    }
  }

  db.prepare('INSERT OR IGNORE INTO user_preferences (user_id, preferences, updated_at) VALUES (?, ?, ?)')
    .run('default', '{}', Date.now())

  logger.info('Database initialized successfully')

  return db
}
