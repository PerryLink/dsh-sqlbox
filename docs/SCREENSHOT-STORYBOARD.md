# dsh-sqlbox 3-Shot 实拍分镜与无头实拍方案

> 本文档为内部实拍分镜脚本（已在 `package.json#files` 中通过 `!docs/SCREENSHOT-STORYBOARD.md` 排除发包）。在真实 `1440×900` PNG 落地并通过脱敏复检前，严禁在 11 语 `README*.md` 中写入不存在的图片路径。

## 一、3-Shot 分镜矩阵（1440×900，统一深色或浅色主题）

| 镜头编号 | 目标文件名 | 画面主题 | 真实 UI / 实测要素（零虚构） | 脱敏检查要点 |
| :--- | :--- | :--- | :--- | :--- |
| **Shot 01（全宽首图）** | `docs/assets/shot01-schema-and-query.png` | `sql_list_connections` + `sql_inspect_schema` + `sql_query` 自动限行查询 | 在 DSH 聊天界面展示合成 SQLite 演示库连接列表（连接串脱敏）、表结构检视结果以及自动追加 `LIMIT 200` 的查询返回 | 使用 `C:\dshcap\dsh-sqlbox\demo.sqlite` 合成订单演示表，不含真实客户或业务数据 |
| **Shot 02（左栏守卫）** | `docs/assets/shot02-guard-anti-bypass.png` | 三层 SQL 防绕过守卫拦截危险语句 | 展示在 `readOnly: true` 下向 `sql_query` 提交 `DROP TABLE`、`ATTACH DATABASE` 或分号多语句堆叠时，词法预检查即时阻断并给出明确拦截原因 | 仅使用合成表名 `demo_orders`，隐藏本机用户名 |
| **Shot 03（右栏导出）** | `docs/assets/shot03-explain-and-csv.png` | `sql_explain` 执行计划与 `sql_export_csv` 流式导出前 10 行样例 | 展示查询执行计划输出与 `sql_export_csv` 流式落盘后的文件路径及前 10 行预览表格 | 导出路径脱敏为合成工作区相对路径 |

## 二、无头 Playwright 隔离实拍方案（遵循 `C:\dshcap\` 规范）

1. **隔离目录**：在 `C:\dshcap\dsh-sqlbox\` 下创建独立临时 profile 与合成 `demo.sqlite`（含 500 行合成订单样例），严禁连接生产库或用户真实数据库。
2. **启动与视口**：以 `1440×900`、`deviceScaleFactor: 1` 启动无头 Chromium，连接本地隔离 DSH Web UI 依次触发：
   - 场景 1：调用 `sql_list_connections`、`sql_inspect_schema` 与 `sql_query`，截取主视口为 `shot01-schema-and-query.png`；
   - 场景 2：提交一条只读模式拦截用例（如 `ATTACH DATABASE` 或多语句 `;`），截取守卫拦截回显为 `shot02-guard-anti-bypass.png`；
   - 场景 3：调用 `sql_explain` 与 `sql_export_csv`，截取执行计划与前 10 行样例为 `shot03-explain-and-csv.png`。
3. **落盘与嵌入**：人工复检 3 张 PNG 脱敏合规后复制到 `docs/assets/`，在 `package.json#files` 中补充 `"docs/assets/*.png"`，再按 11 语规范嵌入全部 11 份 `README*.md` 第 11 行 `</div>` 之后。
