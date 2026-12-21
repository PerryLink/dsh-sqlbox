# dsh-sqlbox（只读优先多库 SQL 工作台）

> **npm 包名**：`dsh-sqlbox` · **Cordis Row ID**：`perrylink-sql-workbench` · **Wave 1 (P0 底座)**

## 能力边界
- **做什么**：覆盖本地 SQLite（Node 24 内置 `node:sqlite` 零原生编译）及 PostgreSQL / MySQL / ClickHouse / DuckDB 适配契约，支持只读 Schema 探查、自动 `LIMIT 200` 查询、执行计划与大结果集 CSV 落盘导出（仅返回前 10 行样例）。
- **不做什么**：绝不捆绑原生 C++ 编译依赖（G4）；绝不在返回或日志中回显数据库密码。

## 安全模型（G1–G8）
- **三层防绕过只读护栏（G5）**：SQL 词法预检严格拦截 `COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION`、多语句 `;` 堆叠及写关键字；同时在 `tools/pre-execute` 钩子与 Fail-Closed `ctx.approval` 层强制拦截。
- **凭证零明文（G6）**：通过 `dsh-keyseam`（`perrylinkSecret`）获取临时句柄，连接串自动脱敏。

## 工具清单（5 个）
`sql_list_connections` · `sql_inspect_schema` · `sql_query` · `sql_explain` · `sql_export_csv`

## 快速开始
```yaml
- insert:
    - id: perrylink-sql-workbench
      name: 'dsh-sqlbox'
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```
运行校验：`pnpm run check`
