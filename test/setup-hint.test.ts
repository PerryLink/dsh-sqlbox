import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

test('sql_list_connections returns structured setupHint when no connections are configured', async () => {
  const registered: Array<{ name: string; execute: (args?: unknown) => Promise<Record<string, unknown>> }> = []
  await apply({
    get: () => undefined,
    tools: { register: (t: { name: string; execute: (args?: unknown) => Promise<Record<string, unknown>> }) => registered.push(t) },
    on: () => undefined,
  } as never, { connections: [] })

  const listTool = registered.find((t) => t.name === 'sql_list_connections')
  assert.ok(listTool)
  const out = await listTool.execute({})
  assert.deepEqual(out.connections, [])
  const hint = out.setupHint as { code?: string; nextAction?: string } | undefined
  assert.ok(hint && typeof hint === 'object')
  assert.match(hint.code ?? '', /^E_/)
  assert.ok(typeof hint.nextAction === 'string' && hint.nextAction.length > 0)
})
