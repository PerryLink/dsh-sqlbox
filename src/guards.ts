import { SqlWorkbenchError, type ApprovalGate } from './contracts.js'

const FORBIDDEN_ALWAYS_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bCOPY\b[\s\S]*\bTO\s+PROGRAM\b/i, reason: 'COPY TO PROGRAM command execution is forbidden' },
  { pattern: /\bINTO\s+(OUTFILE|DUMPFILE)\b/i, reason: 'INTO OUTFILE/DUMPFILE filesystem write is forbidden' },
  { pattern: /\bATTACH\s+DATABASE\b/i, reason: 'ATTACH DATABASE is forbidden' },
  { pattern: /\bLOAD_EXTENSION\b/i, reason: 'LOAD_EXTENSION is forbidden' },
]

const WRITE_KEYWORDS = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|REPLACE|GRANT|REVOKE|MERGE|CALL|EXEC|EXECUTE|VACUUM|REINDEX)\b/i
const ALLOWED_RO_PREFIX = /^(SELECT|WITH|EXPLAIN|SHOW|DESCRIBE|DESC)\b/i

function stripCommentsAndStrings(sql: string): string {
  let out = ''
  let i = 0
  while (i < sql.length) {
    const ch = sql[i]
    const next = sql[i + 1]
    if (ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i++
      out += ' '
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++
      i += 2
      out += ' '
      continue
    }
    if (ch === "'" || ch === '"') {
      const quote = ch
      i++
      while (i < sql.length) {
        if (sql[i] === quote && sql[i + 1] === quote) { i += 2; continue }
        if (sql[i] === quote) { i++; break }
        i++
      }
      out += "''"
      continue
    }
    out += ch
    i++
  }
  return out.trim()
}

export function validateSqlStatement(sql: string, readOnly: boolean): { isWrite: boolean; normalized: string } {
  const cleaned = stripCommentsAndStrings(sql)
  if (!cleaned) {
    throw new SqlWorkbenchError('E_SQL_EMPTY', 'SQL statement cannot be empty')
  }

  // Block stacked multi-statements (allow single optional trailing semicolon)
  const withoutTrailingSemi = cleaned.replace(/;\s*$/, '')
  if (withoutTrailingSemi.includes(';')) {
    throw new SqlWorkbenchError('E_SQL_MULTI_STATEMENT', 'Multi-statement SQL stacking via semicolon is strictly forbidden')
  }

  for (const rule of FORBIDDEN_ALWAYS_PATTERNS) {
    if (rule.pattern.test(withoutTrailingSemi)) {
      throw new SqlWorkbenchError('E_SQL_FORBIDDEN_CONSTRUCT', rule.reason)
    }
  }

  const isPragmaWrite = /^PRAGMA\b[\s\S]*=/i.test(withoutTrailingSemi)
  const hasWriteKeyword = WRITE_KEYWORDS.test(withoutTrailingSemi) || isPragmaWrite
  const startsWithReadOnly = ALLOWED_RO_PREFIX.test(withoutTrailingSemi)
  const isWrite = hasWriteKeyword || !startsWithReadOnly

  if (readOnly && isWrite) {
    throw new SqlWorkbenchError(
      'E_SQL_READONLY_VIOLATION',
      'Only single read-only SELECT/WITH/EXPLAIN statements are permitted in readOnly mode',
    )
  }

  return { isWrite, normalized: withoutTrailingSemi }
}

export async function enforceSqlWriteApproval(params: {
  alias: string
  sql: string
  readOnly: boolean
  approval?: ApprovalGate
}): Promise<void> {
  const check = validateSqlStatement(params.sql, params.readOnly)
  if (!check.isWrite) return
  if (!params.approval) {
    throw new SqlWorkbenchError(
      'E_SQL_APPROVAL_REQUIRED',
      'Fail-closed: ctx.approval is required before executing any mutating SQL statement',
    )
  }
  const decision = await params.approval.request({
    action: 'sql_query:write',
    summary: `Execute mutating SQL on "${params.alias}"`,
    details: { alias: params.alias, sqlPreview: params.sql.slice(0, 300) },
  })
  if (!decision.approved) {
    throw new SqlWorkbenchError('E_SQL_APPROVAL_REJECTED', decision.reason || 'SQL write rejected by approval gate')
  }
}

export function sanitizeConnectionString(input: string): string {
  return input.replace(/(:\/\/[^:@/\s]+:)([^@/\s]+)(@)/g, '$1[REDACTED]$3')
}

export function applyDefaultLimit(sql: string, defaultLimit: number): string {
  const trimmed = sql.trim().replace(/;\s*$/, '')
  if (/^\s*(SELECT|WITH)\b/i.test(trimmed) && !/\bLIMIT\s+\d+\b/i.test(trimmed)) {
    return `${trimmed} LIMIT ${defaultLimit}`
  }
  return trimmed
}

export function clampSummary(text: string, maxBytes = 8192): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text
  const suffix = '\n...[truncated to <=8 KB budget]'
  return Buffer.from(text, 'utf8').subarray(0, maxBytes - Buffer.byteLength(suffix, 'utf8')).toString('utf8') + suffix
}
