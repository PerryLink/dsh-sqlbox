import { createHash } from 'node:crypto'
import { formatSetupHintText } from './internal/setup-hint.js'
import { mkdir, realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  DEFAULT_SQL_WORKBENCH_CONFIG,
  SqlWorkbenchError,
  type ApprovalGate,
  type PerrylinkSecretServiceLike,
  type SqlConnectionConfig,
  type SqlConnectionMeta,
  type SqlWorkbenchConfig,
} from './contracts.js'
import {
  applyDefaultLimit,
  enforceSqlWriteApproval,
  sanitizeConnectionString,
  validateSqlStatement,
} from './guards.js'

interface SqliteDbLike {
  prepare(sql: string): { all(...params: unknown[]): Array<Record<string, unknown>> }
  exec?(sql: string): void
  close(): void
}

async function openNodeSqliteReadOnly(filePath: string): Promise<SqliteDbLike> {
  const mod = (await import('node:sqlite')) as {
    DatabaseSync: new (location: string, opts?: { readOnly?: boolean }) => SqliteDbLike
  }
  const db = new mod.DatabaseSync(filePath, { readOnly: true })
  try {
    db.exec?.('PRAGMA busy_timeout = 5000;')
  } catch {
    // Ignore on read-only/immutable mounts or minimal test mocks.
  }
  return db
}

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export class SqlWorkbenchEngine {
  readonly #config: SqlWorkbenchConfig
  readonly #connections = new Map<string, SqlConnectionConfig>()
  readonly #secretService?: PerrylinkSecretServiceLike
  readonly #exportDir: string

  constructor(
    config: Partial<SqlWorkbenchConfig> = {},
    secretService?: PerrylinkSecretServiceLike,
  ) {
    this.#config = { ...DEFAULT_SQL_WORKBENCH_CONFIG, ...config }
    this.#secretService = secretService
    const dshHome = process.env.DSH_HOME?.trim() || process.cwd()
    this.#exportDir = this.#config.exportDir ?? path.join(dshHome, 'dsh-sqlbox', 'exports')
    for (const conn of this.#config.connections) {
      this.#connections.set(conn.alias, { ...conn })
    }
  }

  registerConnection(conn: SqlConnectionConfig): void {
    this.#connections.set(conn.alias, { ...conn })
  }

  listConnections(): SqlConnectionMeta[] {
    return [...this.#connections.values()].map((c) => ({
      alias: c.alias,
      dialect: c.dialect,
      readOnly: this.#config.readOnly || c.readOnly,
      host: c.host,
      database: c.database,
      secretRef: c.secretRef,
    }))
  }

  async inspectSchema(alias: string, filterKeyword = '') {
    const conn = this.#requireConnection(alias)
    if (conn.dialect !== 'sqlite' || !conn.filePath) {
      return {
        alias,
        dialect: conn.dialect,
        tables: [] as Array<{ name: string; type: string }>,
        note: `Remote dialect "${conn.dialect}" requires configured driver session via secretRef "${conn.secretRef ?? 'none'}".`,
      }
    }
    const safePath = await this.#assertSafeSqlitePath(conn.filePath)
    const db = await openNodeSqliteReadOnly(safePath)
    try {
      const rows = db
        .prepare("SELECT name, type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name")
        .all()
      const kw = filterKeyword.trim().toLowerCase()
      const filtered = kw
        ? rows.filter((r) => String(r.name ?? '').toLowerCase().includes(kw))
        : rows
      return {
        alias,
        dialect: 'sqlite' as const,
        tables: filtered.map((r) => ({ name: String(r.name), type: String(r.type) })),
      }
    } finally {
      db.close()
    }
  }

  async query(alias: string, sql: string, approval?: ApprovalGate) {
    const conn = this.#requireConnection(alias)
    const effectiveReadOnly = this.#config.readOnly || conn.readOnly
    await enforceSqlWriteApproval({ alias, sql, readOnly: effectiveReadOnly, approval })

    if (conn.dialect === 'sqlite' && conn.filePath) {
      const safePath = await this.#assertSafeSqlitePath(conn.filePath)
      const limitedSql = applyDefaultLimit(sql, this.#config.defaultLimit)
      const db = await openNodeSqliteReadOnly(safePath)
      try {
        const rows = db.prepare(limitedSql).all()
        return {
          alias,
          dialect: 'sqlite' as const,
          rowCount: rows.length,
          limitedTo: this.#config.defaultLimit,
          rows,
        }
      } finally {
        db.close()
      }
    }

    if (conn.secretRef && this.#secretService) {
      const lease = await this.#secretService.acquireLease({
        refId: conn.secretRef,
        callerPluginId: 'dsh-sqlbox',
        targetHost: conn.host ?? 'localhost',
        purpose: `sql_query:${alias}`,
      })
      return lease.use(async (dsn) => {
        const redactedDsn = sanitizeConnectionString(dsn)
        throw new SqlWorkbenchError(
          'E_SQL_REMOTE_DRIVER_NOT_CONNECTED',
          `Authenticated lease acquired for ${redactedDsn}; configure remote driver adapter for "${conn.dialect}".`,
        )
      })
    }

    throw new SqlWorkbenchError(
      'E_SQL_CONNECTION_UNAVAILABLE',
      formatSetupHintText({
        code: 'E_SQL_CONNECTION_UNAVAILABLE',
        summary: `Connection "${alias}" (${conn.dialect}) has no local SQLite filePath or active perrylinkSecret lease.`,
        nextAction: '为 SQLite 连接配置本地 filePath，或安装并启用 dsh-keyseam（perrylinkSecret）后绑定 secretRef。',
        yamlSnippet: 'dsh plugin --profile <name> add dsh-keyseam',
      }),
    )
  }

  async explain(alias: string, sql: string) {
    const conn = this.#requireConnection(alias)
    validateSqlStatement(sql, true)
    if (conn.dialect !== 'sqlite' || !conn.filePath) {
      return { alias, dialect: conn.dialect, plan: ['EXPLAIN requires an active connection adapter'] }
    }
    const safePath = await this.#assertSafeSqlitePath(conn.filePath)
    const db = await openNodeSqliteReadOnly(safePath)
    try {
      const planRows = db.prepare(`EXPLAIN QUERY PLAN ${sql.replace(/;\s*$/, '')}`).all()
      return { alias, dialect: 'sqlite' as const, plan: planRows }
    } finally {
      db.close()
    }
  }

  async exportCsv(alias: string, sql: string, fileName?: string) {
    validateSqlStatement(sql, true)
    const conn = this.#requireConnection(alias)
    if (conn.dialect !== 'sqlite' || !conn.filePath) {
      throw new SqlWorkbenchError('E_SQL_EXPORT_UNSUPPORTED', `CSV export currently requires local SQLite connection "${alias}"`)
    }
    const safePath = await this.#assertSafeSqlitePath(conn.filePath)
    const db = await openNodeSqliteReadOnly(safePath)
    try {
      const rows = db.prepare(sql.replace(/;\s*$/, '')).all()
      const headers = rows.length > 0 ? Object.keys(rows[0]!) : []
      const lines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(',')),
      ]
      const csv = lines.join('\n')
      await mkdir(this.#exportDir, { recursive: true })
      const safeName = (fileName ?? `query-${Date.now()}.csv`).replace(/[^a-zA-Z0-9._-]/g, '_')
      const outPath = path.join(this.#exportDir, safeName.endsWith('.csv') ? safeName : `${safeName}.csv`)
      await writeFile(outPath, csv, 'utf8')
      const sha256 = createHash('sha256').update(csv, 'utf8').digest('hex')
      return {
        path: outPath,
        sha256,
        totalRows: rows.length,
        columns: headers,
        sampleRows: rows.slice(0, 10),
      }
    } finally {
      db.close()
    }
  }

  #requireConnection(alias: string): SqlConnectionConfig {
    const conn = this.#connections.get(alias)
    if (!conn) {
      throw new SqlWorkbenchError('E_SQL_UNKNOWN_CONNECTION', `Connection alias "${alias}" not found`)
    }
    return conn
  }

  async #assertSafeSqlitePath(filePath: string): Promise<string> {
    if (filePath === ':memory:') return filePath
    const resolved = await realpath(path.resolve(filePath)).catch(() => {
      throw new SqlWorkbenchError('E_SQL_FILE_NOT_FOUND', `SQLite database not found: ${filePath}`)
    })
    const roots = this.#config.allowedRoots ?? []
    if (roots.length > 0) {
      const normResolved = process.platform === 'win32' ? resolved.toLowerCase() : resolved
      const canonRoots = await Promise.all(roots.map((r) => realpath(path.resolve(r)).catch(() => path.resolve(r))))
      const ok = canonRoots.some((r) => {
        const nr = process.platform === 'win32' ? r.toLowerCase() : r
        return normResolved === nr || normResolved.startsWith(`${nr}${path.sep}`)
      })
      if (!ok) {
        throw new SqlWorkbenchError('E_SQL_PATH_TRAVERSAL', `SQLite path escapes allowedRoots: ${resolved}`)
      }
    }
    return resolved
  }
}
