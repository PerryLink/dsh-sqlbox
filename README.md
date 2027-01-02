<div align="center">

# dsh-sqlbox

**面向 DeepSeek Harness 的只读优先多数据库 SQL 工作台插件**

`v0.1.4` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

**简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-sql-workbench` · Zero native deps
<!-- /automd:compat -->

## 痛点与定位

让 Agent 直接操作数据库时，最容易出现两类事故：一是误执行写操作或通过 `ATTACH DATABASE` / `COPY ... TO PROGRAM` / 分号堆叠绕过只读限制，二是把明文连接串或万行查询结果塞进模型上下文。`dsh-sqlbox`（Cordis ID `perrylink-sql-workbench`）是面向 DeepSeek Harness 的**只读优先多数据库 SQL 工作台**，直接复用 Node 24 内置 `node:sqlite`，并定义纯 JS 的 PostgreSQL、MySQL、ClickHouse 与 DuckDB 适配器契约。

- **零原生编译开箱即用**：本地 SQLite 文件直接走 Node 24 `node:sqlite`，无需 C++ 编译环境，也无需安装 `dsh-keyseam`。
- **三层 SQL 防绕过守卫**：词法预检查 + `tools/pre-execute` 钩子 + 可选写模式的 Fail-Closed `ctx.approval` 人工审批。
- **零明文凭据与上下文限流**：远程库凭据经 `dsh-keyseam`（`perrylinkSecret`）宿主侧注入并自动脱敏连接串；`sql_query` 默认追加 `LIMIT 200`，大结果集走 `sql_export_csv` 流式落盘并仅回传前 10 行样例。

## 架构与数据流

1. **连接与凭据隔离**：读取用户配置的本地 SQLite 或远程纯 JS 适配器（通过 `./contracts` 扩展 PostgreSQL / MySQL / ClickHouse / DuckDB）；远程凭据仅在宿主内存中经 `dsh-keyseam` 解析注入，返回结果自动脱敏连接串。
2. **第一层词法预检查**：静态拦截 `COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION`、`;` 多语句堆叠及只读模式下的写关键字。
3. **第二与第三层执行门控**：`tools/pre-execute` 钩子复核连接模式与语句类型；即使显式设置 `readOnly: false`，所有写语句仍强制经 Fail-Closed `ctx.approval` 人工确认。
4. **有界查询与流式导出**：`sql_query` 未显式指定 `LIMIT` 时自动追加 `defaultLimit`（默认 `200`）；大结果集由 `sql_export_csv` 流式写入本地 CSV，仅向对话返回前 10 行样例。

## 3 分钟上手

### 1. 安装插件

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

### 2. 配置 `cordis.patch.yml` 并验证挂载

```yaml
- insert:
    - id: perrylink-sql-workbench
      name: dsh-sqlbox
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```

```powershell
dsh --profile <name> --dump-config | Select-String 'perrylink-sql-workbench'
```

### 3. 装完后第一句试试

重启对应 profile 后，在对话中直接输入：
> 用 `sql_list_connections` 列出可用数据库连接，并用 `sql_inspect_schema` 查看首个数据库的表结构。

卸载命令：`dsh plugin --profile <name> remove dsh-sqlbox`。

## 核心能力与安全边界

| 工具名 | 权限 / 风险 | 安全机制与用途 |
| :--- | :--- | :--- |
| `sql_list_connections` | 只读 | 列出已配置的数据库连接与方言（连接串强制脱敏） |
| `sql_inspect_schema` | 只读 | 检查数据库表、列、主键与索引结构 |
| `sql_query` | 只读优先 / 可选审批写 | 执行 SQL 查询，默认追加 `LIMIT 200`；只读模式拦截所有写语句 |
| `sql_explain` | 只读 | 获取查询执行计划以辅助慢查询排查 |
| `sql_export_csv` | 只读查询 + 本地流式写 | 流式导出大结果集至指定 CSV 路径，仅向对话返回前 10 行样例 |

- **连接本地 SQLite 无需 `dsh-keyseam`**：连接需要账号密码的 PostgreSQL / MySQL / ClickHouse 时，先通过 `dsh-keyseam` 录入凭据句柄。
- **完整参考**：详见 [docs/configuration.md](docs/configuration.md) 与 [docs/family.md](docs/family.md)。

## 配置说明

| 键 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 是否启用 SQL 工作台工具集 |
| `readOnly` | `boolean` | `true` | 默认只读模式；关闭后写操作仍受 Fail-Closed `ctx.approval` 人工审批保护 |
| `defaultLimit` | `number` | `200` | `sql_query` 未显式指定 `LIMIT` 时自动追加的行数上限 |

## 开发与许可

```bash
# 运行类型检查、单元测试、G1-G8 静态门禁与 11 语 README 同步校验
pnpm run check
```

- **运行环境**：Node `^24.22.3 || >=26.13.1`，DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`
- **开源协议**：[Apache-2.0](LICENSE)

<!-- automd:footer -->
© PerryLink · Apache-2.0 · `dsh-sqlbox`
<!-- /automd:footer -->
