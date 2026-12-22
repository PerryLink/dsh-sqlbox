# dsh-sqlbox 配置与工具参考

本文档汇总 `dsh-sqlbox` 的 Cordis 配置键、五个 SQL 工具签名、数据库适配器与三层防绕过守卫说明。

## 1. Cordis 配置键

在 profile 的 `cordis.patch.yml` 中使用行 ID `perrylink-sql-workbench` 挂载：

```yaml
- insert:
    - id: perrylink-sql-workbench
      name: dsh-sqlbox
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```

| 配置键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `enabled` | `boolean` | `true` | 是否启用 SQL 工作台工具集 |
| `readOnly` | `boolean` | `true` | 默认只读模式；关闭后写操作仍受 `ctx.approval` fail-closed 审批保护 |
| `defaultLimit` | `number` | `200` | `sql_query` 未显式指定 `LIMIT` 时自动追加的行数上限 |

## 2. 工具列表

| 工具名 | 权限/风险 | 说明 |
|---|---|---|
| `sql_list_connections` | 只读 | 列出已配置的数据库连接与方言（连接串脱敏，不返回明文凭据） |
| `sql_inspect_schema` | 只读 | 查看指定连接的表、列、主键与索引结构 |
| `sql_query` | 只读优先 / 可选审批写 | 执行 SQL 查询，默认自动加 `LIMIT 200`；只读模式下拒绝一切写语句 |
| `sql_explain` | 只读 | 输出查询执行计划，辅助排查慢查询 |
| `sql_export_csv` | 只读查询 + 本地流式写 | 将大结果集流式导出为 CSV，并在返回中附带前 10 行样例 |

## 3. 数据库驱动与凭据管理

- **SQLite**：使用 Node 24 内置 `node:sqlite`，零原生 C++ 编译依赖。
- **PostgreSQL / MySQL / ClickHouse / DuckDB**：通过纯 JS 适配器契约接入。
- **零明文凭据**：通过 `dsh-keyseam` 的 `perrylinkSecret` 能力注入连接凭据，输出与日志中的连接字符串自动脱敏。

## 4. 三层 SQL 防绕过守卫（G1–G8）

1. **词法预检查**：静态拦截 `COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION`、分号（`;`）多语句堆叠以及未授权写关键字。
2. **`tools/pre-execute` 钩子**：在工具执行前再次校验连接模式与语句类别。
3. **Fail-closed `ctx.approval`**：当显式开启可选写模式时，所有写语句必须经过宿主人工审批确认，审批不可用或拒绝时一律中止。
