# 只读多库 SQL 工作台（dsh-sqlbox）

面向 DeepSeek Harness 的只读优先多数据库 SQL 工作台：内置 Node 24 `node:sqlite` 与纯 JS PostgreSQL / MySQL / ClickHouse / DuckDB 适配器契约、三层 SQL 防绕过守卫、`dsh-keyseam` 零明文凭据注入与流式 CSV 导出。

## 信任与资源边界

| 维度 | 当前规格 |
| :--- | :--- |
| 模型工具占用 | 注册 **5 个专注 SQL 工具**（`sql_list_connections`、`sql_inspect_schema`、`sql_query`、`sql_explain`、`sql_export_csv`） |
| 零原生编译 | SQLite 直接使用 Node 24 内置 `node:sqlite`，无需 C++ 编译环境或 `postinstall` 脚本 |
| 三层防绕过守卫 | 词法预检查 + `tools/pre-execute` 钩子 + 可选写模式 Fail-Closed `ctx.approval` 人工审批 |
| 零明文凭据 | 远程库账号密码由 `dsh-keyseam`（`perrylinkSecret`）宿主侧注入，连接串在输出中自动脱敏 |
| 大结果集控制 | `sql_query` 默认追加 `LIMIT 200`；大结果经 `sql_export_csv` 流式落盘，仅向对话返回前 10 行样例 |

## 为什么不在对话里裸跑数据库客户端

- **默认只读防误改**：`readOnly: true` 下静态拦截所有写语句、DDL、`COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION` 与分号多语句堆叠。
- **开箱即用与多库扩展**：本地 SQLite 文件无需安装 `dsh-keyseam` 即可探查；通过 `./contracts` 统一接入 PostgreSQL、MySQL、ClickHouse、DuckDB 纯 JS 驱动。
- **上下文体积可控**：自动限行与流式 CSV 导出避免万行查询撑爆会话上下文。

## 快速安装

### 方式一：DSH 官方市场（推荐）

在 DeepSeek Harness 打开 **Discover（插件市场）**，搜索 `dsh-sqlbox` 或 `只读多库 SQL 工作台`，点击 **Install** 并按提示重启 profile 生效。

### 方式二：CLI 命令安装

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

## 最小配置示例（`cordis.patch.yml`）

```yaml
- insert:
    - id: perrylink-sql-workbench
      name: dsh-sqlbox
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```

安装后在对话中直接输入：用 `sql_list_connections` 列出可用数据库连接，并用 `sql_inspect_schema` 查看首个数据库的表结构。

## 常用配置项

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `enabled` | `true` | 是否启用 SQL 工作台工具集 |
| `readOnly` | `true` | 默认只读模式；关闭后写操作仍受 Fail-Closed `ctx.approval` 人工审批保护 |
| `defaultLimit` | `200` | `sql_query` 未显式指定 `LIMIT` 时自动追加的行数上限 |

## 安全与隐私边界

- **静态词法阻断**：在语句送达驱动前拦截 `COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION` 与 `;` 多语句堆叠，杜绝通过 SQL 越权读写宿主文件系统或执行外部命令。
- **写操作 Fail-Closed 审批**：即使显式配置 `readOnly: false`，所有写语句仍强制走宿主 `ctx.approval`，审批不可用或被拒时一律中止。
- **零明文凭据边界**：数据库连接密码仅由 `dsh-keyseam` 在宿主内存中解析注入，连接字符串在工具返回与日志中强制脱敏，仅读写用户配置的数据源与指定 CSV 导出路径。
