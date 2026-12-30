import { defineTool as baseDefineTool, type InferArgs, type ParameterSchemaSpec, type ToolDefinition, type ValueSchemaSpec } from '@deepseek-ai/dsh-tools'
import type { Context } from '@deepseek-ai/cordis'
import {
  DEFAULT_SQL_WORKBENCH_CONFIG,
  type ApprovalGate,
  type PerrylinkSecretServiceLike,
  type SqlWorkbenchConfig,
} from './contracts.js'
import { SqlWorkbenchEngine } from './core.js'
import { clampSummary, validateSqlStatement } from './guards.js'
import { formatSetupHintText, toStructuredSetupHint, type SetupHintPayload } from './internal/setup-hint.js'
import { isFiberLive } from '@perrylink/dsh-core/runtime/lifecycle'

export * from './contracts.js'
export * from './core.js'
export * from './guards.js'

type TextBlock = { type: 'text'; text: string }

function defineTool<S extends ParameterSchemaSpec, R>(options: {
  name: string
  description: string
  parameters: S
  output: { schema: ValueSchemaSpec; render: (args: InferArgs<S>, value: any) => TextBlock[] }
  isConcurrencySafe?: (args: InferArgs<S>) => boolean
  execute: (args: InferArgs<S>, exec?: any) => Promise<R>
}): ToolDefinition {
  return baseDefineTool(options as never)
}

export const name = 'dsh-sqlbox'
export const inject = ['tools'] as const

export interface SqlWorkbenchContext extends Context {
  perrylinkSecret?: PerrylinkSecretServiceLike
  approval?: ApprovalGate
}

const text = (value: string) => [{ type: 'text' as const, text: clampSummary(value) }]

const SETUP_HINT_SCHEMA: ValueSchemaSpec = {
  type: 'object',
  additionalProperties: false,
  properties: {
    code: { type: 'string', required: true },
    summary: { type: 'string', required: true },
    nextAction: { type: 'string', required: true },
    yamlSnippet: { type: 'string' },
  },
}

export function createTools(engine: SqlWorkbenchEngine, approval?: ApprovalGate) {
  const listConnections = defineTool({
    name: 'sql_list_connections',
    description: 'List configured database connection aliases, dialects, and readOnly flags without exposing credentials.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          connections: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                alias: { type: 'string', required: true },
                dialect: { type: 'string', required: true },
                readOnly: { type: 'boolean', required: true },
                host: { type: 'string' },
                database: { type: 'string' },
                secretRef: { type: 'string' },
                filePath: { type: 'string' },
              },
            },
          },
          setupHint: SETUP_HINT_SCHEMA,
        },
      },
      render: (_args, value: { connections: Array<{ alias: string; dialect: string; readOnly: boolean }>; setupHint?: SetupHintPayload }) =>
        text(
          value.connections.map((c) => `${c.alias} (${c.dialect}, ro=${c.readOnly})`).join('; ') ||
          (value.setupHint ? formatSetupHintText(value.setupHint) : 'No connections configured.'),
        ),
    },
    isConcurrencySafe: () => true,
    async execute() {
      const connections = engine.listConnections()
      if (connections.length === 0) {
        return {
          connections,
          setupHint: toStructuredSetupHint({
            code: 'E_SQL_NO_CONNECTIONS',
            summary: '尚未配置任何数据库连接（connections 为空）。',
            nextAction: '在 profile 配置中添加至少一个 SQLite（filePath）或远程数据库（配 secretRef + dsh-keyseam）连接并重启 profile。',
            yamlSnippet: 'connections:\n  - alias: local-demo\n    dialect: sqlite\n    filePath: ./demo.db\n    readOnly: true',
          }),
        }
      }
      return { connections }
    },
  })

  const inspectSchema = defineTool({
    name: 'sql_inspect_schema',
    description: 'Inspect tables and views in a connection with optional keyword filter.',
    parameters: {
      alias: { type: 'string', required: true },
      keyword: { type: 'string' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          alias: { type: 'string', required: true },
          dialect: { type: 'string', required: true },
          tables: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                name: { type: 'string', required: true },
                type: { type: 'string', required: true },
              },
            },
          },
          note: { type: 'string' },
        },
      },
      render: (_args, value: { alias: string; tables: Array<{ name: string }> }) =>
        text(`Schema "${value.alias}": ${value.tables.length} table(s)/view(s).`),
    },
    isConcurrencySafe: () => true,
    async execute(args) {
      return engine.inspectSchema(args.alias, args.keyword)
    },
  })

  const sqlQuery = defineTool({
    name: 'sql_query',
    description: 'Execute a single read-only SQL query with automatic LIMIT 200 and 3-layer anti-bypass protection.',
    parameters: {
      alias: { type: 'string', required: true },
      sql: { type: 'string', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          alias: { type: 'string', required: true },
          dialect: { type: 'string', required: true },
          rowCount: { type: 'number', required: true },
          limitedTo: { type: 'number', required: true },
          rows: { type: 'array', items: { type: 'object', additionalProperties: true }, required: true },
        },
      },
      render: (_args, value: { alias: string; rowCount: number }) =>
        text(`Query on "${value.alias}" returned ${value.rowCount} row(s).`),
    },
    async execute(args) {
      return engine.query(args.alias, args.sql, approval)
    },
  })

  const sqlExplain = defineTool({
    name: 'sql_explain',
    description: 'Show query execution plan for a read-only SQL statement.',
    parameters: {
      alias: { type: 'string', required: true },
      sql: { type: 'string', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          alias: { type: 'string', required: true },
          dialect: { type: 'string', required: true },
          plan: {
            type: 'array',
            required: true,
            items: { oneOf: [{ type: 'string' }, { type: 'object', additionalProperties: true }] },
          },
        },
      },
      render: (_args, value: { alias: string; plan: unknown[] }) =>
        text(`EXPLAIN "${value.alias}": ${JSON.stringify(value.plan)}`),
    },
    isConcurrencySafe: () => true,
    async execute(args) {
      return engine.explain(args.alias, args.sql)
    },
  })

  const sqlExportCsv = defineTool({
    name: 'sql_export_csv',
    description: 'Export a read-only SQL result set to local CSV and return only the first 10 sample rows + SHA-256.',
    parameters: {
      alias: { type: 'string', required: true },
      sql: { type: 'string', required: true },
      fileName: { type: 'string' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string', required: true },
          sha256: { type: 'string', required: true },
          totalRows: { type: 'number', required: true },
          columns: { type: 'array', items: { type: 'string' }, required: true },
          sampleRows: { type: 'array', items: { type: 'object', additionalProperties: true }, required: true },
        },
      },
      render: (_args, value: { path: string; totalRows: number }) =>
        text(`Exported ${value.totalRows} row(s) -> ${value.path}`),
    },
    async execute(args) {
      return engine.exportCsv(args.alias, args.sql, args.fileName)
    },
  })

  return [listConnections, inspectSchema, sqlQuery, sqlExplain, sqlExportCsv]
}

export async function apply(
  ctx: SqlWorkbenchContext,
  rawConfig: Partial<SqlWorkbenchConfig> = {},
): Promise<void> {
  if (!isFiberLive(ctx)) return
  const fiber = (ctx as { fiber?: { isDisposed?: boolean; signal?: AbortSignal } }).fiber
  const config: SqlWorkbenchConfig = { ...DEFAULT_SQL_WORKBENCH_CONFIG, ...rawConfig }
  const engine = new SqlWorkbenchEngine(config, ctx.get('perrylinkSecret'))
  if (!config.enabled) return

  // Layer 3 defense: tools/pre-execute enforces SQL read-only AST/lexical validation
  ctx.on?.('tools/pre-execute', async (exec, next) => {
    if (fiber?.isDisposed || fiber?.signal?.aborted) return next()
    if ((exec.name === 'sql_query' || exec.name === 'sql_export_csv') && config.readOnly) {
      validateSqlStatement(String((exec.arguments as Record<string, unknown> | undefined)?.sql ?? ''), true)
    }
    return next()
  })

  const registerAll = (): (() => void) => {
    const disposers: Array<() => void> = []
    for (const tool of createTools(engine, ctx.get('approval'))) {
      const dispose = ctx.tools.register(tool)
      if (typeof dispose === 'function') disposers.push(dispose)
    }
    return () => {
      for (const dispose of disposers.reverse()) dispose()
    }
  }
  if (typeof ctx.effect === 'function') {
    ctx.effect(registerAll, 'dsh-sqlbox: tools')
  } else {
    registerAll()
  }
}
