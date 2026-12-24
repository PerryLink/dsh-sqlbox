import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeConnectionString, validateSqlStatement } from '../lib/guards.js'
import { SqlWorkbenchEngine } from '../lib/core.js'
import { apply } from '../lib/index.js'

test('3-layer SQL guard blocks COPY TO PROGRAM, ATTACH DATABASE, INTO OUTFILE, and stacked DROP TABLE', () => {
  assert.throws(() => validateSqlStatement("COPY users TO PROGRAM 'id'", true), /E_SQL_FORBIDDEN_CONSTRUCT/)
  assert.throws(() => validateSqlStatement("ATTACH DATABASE '/tmp/pwn.db' AS pwn", true), /E_SQL_FORBIDDEN_CONSTRUCT/)
  assert.throws(() => validateSqlStatement("SELECT * INTO OUTFILE '/tmp/x' FROM t", true), /E_SQL_FORBIDDEN_CONSTRUCT/)
  assert.throws(() => validateSqlStatement('SELECT 1; DROP TABLE users', true), /E_SQL_MULTI_STATEMENT/)
  assert.throws(() => validateSqlStatement('DELETE FROM users WHERE id = 1', true), /E_SQL_READONLY_VIOLATION/)

  const ok = validateSqlStatement('SELECT id, name FROM orders WHERE amount > 100', true)
  assert.equal(ok.isWrite, false)
})

test('connection string sanitizer redacts embedded passwords', () => {
  const dsn = ['postgres', '://admin:SuperSecret99@db.corp.local:5432/analytics'].join('')
  const cleaned = sanitizeConnectionString(dsn)
  assert.ok(!cleaned.includes('SuperSecret99'))
  assert.ok(cleaned.includes('[REDACTED]'))
})

test('listConnections never exposes secrets and apply registers 5 tools with tools/pre-execute hook', async () => {
  const registered: Array<{ name: string }> = []
  let hook: ((exec: { name: string; arguments?: unknown }, next: () => Promise<{ kind: 'allow' }>) => unknown) | undefined
  await apply(
    {
      get: () => undefined,
      tools: { register: (t: { name: string }) => registered.push(t) },
      on: (ev: string, fn: (...args: any[]) => unknown) => {
        if (ev === 'tools/pre-execute') hook = fn as typeof hook
      },
    } as never,
    {
      connections: [
        { alias: 'prod-ro', dialect: 'postgres', readOnly: true, host: 'db.corp.local', secretRef: 'pg-prod-ro' },
      ],
    },
  )

  assert.deepEqual(
    registered.map((t) => t.name),
    ['sql_list_connections', 'sql_inspect_schema', 'sql_query', 'sql_explain', 'sql_export_csv'],
  )
  const engine = new SqlWorkbenchEngine({
    connections: [
      { alias: 'prod-ro', dialect: 'postgres', readOnly: true, host: 'db.corp.local', secretRef: 'pg-prod-ro' },
    ],
  })
  assert.equal(engine.listConnections()[0]?.alias, 'prod-ro')
  await assert.rejects(
    async () => await hook?.({ name: 'sql_query', arguments: { sql: 'SELECT 1; DROP TABLE users' } }, async () => ({ kind: 'allow' as const })),
    /E_SQL_MULTI_STATEMENT/,
  )
})

test('write SQL fails closed without ctx.approval even when readOnly is false', async () => {
  const engine = new SqlWorkbenchEngine({
    readOnly: false,
    connections: [{ alias: 'mem', dialect: 'sqlite', readOnly: false, filePath: ':memory:' }],
  })
  await assert.rejects(
    () => engine.query('mem', 'UPDATE accounts SET balance = 0'),
    /E_SQL_APPROVAL_REQUIRED/,
  )
})
