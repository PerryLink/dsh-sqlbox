export type SqlDialect = 'sqlite' | 'postgres' | 'mysql' | 'clickhouse' | 'duckdb'

export interface SqlConnectionMeta {
  alias: string
  dialect: SqlDialect
  readOnly: boolean
  host?: string
  database?: string
  secretRef?: string
}

export interface SqlConnectionConfig extends SqlConnectionMeta {
  /** Local file path for SQLite/DuckDB (never contains passwords). */
  filePath?: string
}

export interface SecretLeaseLike {
  readonly refId: string
  use<T>(fn: (secretValue: string) => Promise<T> | T): Promise<T>
  toJSON(): string
}

export interface PerrylinkSecretServiceLike {
  acquireLease(params: {
    refId: string
    callerPluginId: string
    targetHost: string
    purpose: string
  }): Promise<SecretLeaseLike>
}

export interface ApprovalGate {
  request(params: {
    action: string
    summary: string
    details: Record<string, unknown>
  }): Promise<{ approved: boolean; reason?: string }>
}

export interface SqlWorkbenchConfig {
  enabled: boolean
  readOnly: boolean
  defaultLimit: number
  statementTimeoutMs: number
  maxSummaryBytes: number
  connections: SqlConnectionConfig[]
  exportDir?: string
  allowedRoots?: string[]
}

export const DEFAULT_SQL_WORKBENCH_CONFIG: SqlWorkbenchConfig = {
  enabled: true,
  readOnly: true,
  defaultLimit: 200,
  statementTimeoutMs: 10000,
  maxSummaryBytes: 8192,
  connections: [],
}

export class SqlWorkbenchError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(`${code}: ${message}`)
    this.name = 'SqlWorkbenchError'
    this.code = code
  }
}
