# dsh-sqlbox

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

简体中文 | [English](README-en.md)

**面向 DeepSeek Harness 的只读优先多数据库 SQL 工作台：内置 Node 24 `node:sqlite` 与纯 JS 多库适配器契约、三层 SQL 防绕过守卫、密钥隔离注入与流式 CSV 导出。**

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime dependencies
<!-- /automd:compat -->


### 装完后第一句试试

> 用 `sql_list_connections` 列出可用数据库连接，并用 `sql_inspect_schema` 查看首个数据库的表结构。

## 简介

`dsh-sqlbox` 为 DeepSeek Harness 提供安全、只读优先的多数据库查询与分析工作台。插件直接使用 Node 24 内置的 `node:sqlite`（无需本地 C++ 编译），同时定义纯 JS 的 PostgreSQL、MySQL、ClickHouse 与 DuckDB 适配器契约，让 Agent 在严格防绕过守卫与零明文凭据边界内查看表结构、分析执行计划并导出大结果集。

## 快速上手

> **零外部依赖速通提示**：连接本地 SQLite 文件**无需**安装 `dsh-keyseam`；连接需要账号密码的 PostgreSQL / MySQL / ClickHouse 时，请先按 `dsh-keyseam` 快速上手指南录入凭据句柄。

1. 安装插件：

```sh
dsh plugin --profile <name> add dsh-sqlbox
```

2. 在 profile 的 `cordis.patch.yml` 中确认已挂载 `perrylink-sql-workbench` 并验证配置：

```sh
# macOS / Linux
dsh --profile <name> --dump-config | grep perrylink-sql-workbench
# Windows (PowerShell)
dsh --profile <name> --dump-config | Select-String 'perrylink-sql-workbench'
```

3. 在对话中直接发一句：`列出当前可用的数据库连接并查看第一个库的表结构`。卸载请执行 `dsh plugin --profile <name> remove dsh-sqlbox`。


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **零原生编译多库接入**：SQLite 基于 Node 24 内置 `node:sqlite` 开箱即用，并提供 PostgreSQL / MySQL / ClickHouse / DuckDB 纯 JS 适配器契约。
- **五个专注的 SQL 工具**：覆盖连接列表、Schema 检查、自动限行查询（默认 `LIMIT 200`）、执行计划分析（`EXPLAIN`）与流式 CSV 导出。
- **三层 SQL 防绕过守卫**：结合词法预检查、`tools/pre-execute` 钩子与可选写模式的 fail-closed `ctx.approval` 人工审批。
- **零明文凭据边界**：通过 `dsh-keyseam`（`perrylinkSecret`）注入数据库连接凭据，连接字符串在工具输出中自动脱敏。

## 工作原理

工具调用进入插件后，先由词法预检查拦截危险语句（如 `COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION`、分号多语句堆叠及只读模式下的写关键字），再经 `tools/pre-execute` 钩子复核连接模式。查询结果默认追加 `LIMIT 200`；大结果集通过 `sql_export_csv` 流式落盘为 CSV，仅向对话返回前 10 行样例以控制上下文体积。

## 命令、工具与界面

| 工具名 | 权限/风险 | 用途 |
|---|---|---|
| `sql_list_connections` | 只读 | 列出可用数据库连接（连接串自动脱敏） |
| `sql_inspect_schema` | 只读 | 检查数据库表、列、主键与索引结构 |
| `sql_query` | 只读优先 / 可选审批写 | 执行 SQL 查询，默认自动加 `LIMIT 200` |
| `sql_explain` | 只读 | 获取查询执行计划 |
| `sql_export_csv` | 只读查询 + 本地流式写 | 流式导出大结果集到 CSV，并返回前 10 行样例 |

## 配置

在 `cordis.patch.yml` 中使用 ID `perrylink-sql-workbench` 配置插件，完整键说明与防绕过规则见 [docs/configuration.md](docs/configuration.md)。

```yaml
- insert:
    - id: perrylink-sql-workbench
      name: dsh-sqlbox
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```

## 安全边界、权限与已知限制

- **只读优先与写审批**：默认 `readOnly: true`，拦截一切写入与 DDL；即使显式关闭只读模式，所有写语句仍强制经过 fail-closed `ctx.approval` 人工确认。
- **静态防绕过拦截**：禁止 `COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION` 与 `;` 多语句堆叠。
- **凭据安全**：连接密码通过 `dsh-keyseam` 的 `perrylinkSecret` 能力注入，绝不以明文写入对话或返回体。
- **本地读写范围**：仅读取/写入用户配置的数据源与指定的 CSV 导出路径。

## 兼容性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式）
- **Node.js**：`^24.22.3 || >=26.13.1`（依赖内置 `node:sqlite`）
- **Peer Dependencies**：`@deepseek-ai/cordis ^4.3.0`、`@deepseek-ai/dsh-tools >=0.4.0-rc.1 <0.5.0-0`

## 扩展与进阶

插件通过 `./contracts` 导出类型与适配器契约，可按统一接口接入自定义的 PostgreSQL、MySQL、ClickHouse 或 DuckDB 纯 JS 驱动实现，并复用内置的三层 SQL 守卫与脱敏逻辑。

## FAQ

- **包名和仓库名为什么都是 `dsh-sqlbox`？**
  npm 发布包名与 GitHub 仓库名均为 `dsh-sqlbox`；Cordis 挂载行 ID 保留历史名称 `perrylink-sql-workbench`。安装命令请使用 `dsh-sqlbox`。
- **需要安装 `better-sqlite3` 或 C++ 编译工具链吗？**
  不需要。插件直接使用 Node 24 内置的 `node:sqlite`，无原生二进制编译步骤。
- **如何处理超过 200 行的查询结果？**
  使用 `sql_export_csv` 将结果流式写入本地 CSV 文件，对话中仅展示前 10 行样例。

## 生态与互操作

与 `dsh-keyseam` 原生协同实现零明文凭据注入，也可配合财务对账与数据分析插件使用。完整 99 个 PerryLink 插件目录见 [docs/family.md](docs/family.md)。

## 开发与许可证

- 本地验证：`pnpm run check`（依次运行 `typecheck`、`test` 与 `gate`）
- 许可证：Apache-2.0（见 [LICENSE](LICENSE)）

<!-- automd:footer -->
© PerryLink · Apache-2.0 · [GitHub](https://github.com/PerryLink/dsh-sqlbox)
<!-- /automd:footer -->
