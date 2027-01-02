<div align="center">

# dsh-sqlbox

**面向 DeepSeek Harness 的唯讀優先多資料庫 SQL 工作台外掛**

`v0.1.4` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`（已適配 `0.4.1-alpha.1` PTC 預設模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-sql-workbench` · Zero native deps
<!-- /automd:compat -->

## 痛點與定位

讓 Agent 直接操作資料庫時，最容易出現兩類風險：誤執行寫入或透過 `ATTACH DATABASE` / `COPY ... TO PROGRAM` / 分號堆疊繞過唯讀限制，以及把明文連線字串或上萬筆查詢結果塞進模型上下文。`dsh-sqlbox`（Cordis ID `perrylink-sql-workbench`）是面向 DeepSeek Harness 的**唯讀優先多資料庫 SQL 工作台**，直接複用 Node 24 內建 `node:sqlite`，並定義純 JS 的 PostgreSQL、MySQL、ClickHouse 與 DuckDB 介面卡契約。

- **零原生編譯開箱即用**：本機 SQLite 檔案直接走 Node 24 `node:sqlite`，無需 C++ 編譯環境，亦無需安裝 `dsh-keyseam`。
- **三層 SQL 防繞過守衛**：詞法預檢查 + `tools/pre-execute` 鉤子 + 可選寫入模式的 Fail-Closed `ctx.approval` 人工審批。
- **零明文憑證與上下文限流**：遠端庫憑證經 `dsh-keyseam`（`perrylinkSecret`）宿主側注入並自動脫敏連線字串；`sql_query` 預設附加 `LIMIT 200`，大結果集經 `sql_export_csv` 串流寫盤並僅回傳前 10 列樣例。

## 架構與資料流

1. **連線與憑證隔離**：讀取使用者設定的本機 SQLite 或遠端純 JS 介面卡（透過 `./contracts` 擴充 PostgreSQL / MySQL / ClickHouse / DuckDB）；遠端憑證僅在宿主記憶體中經 `dsh-keyseam` 解析注入，回傳結果自動脫敏連線字串。
2. **第一層詞法預檢查**：靜態攔截 `COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION`、`;` 多語句堆疊及唯讀模式下的寫入關鍵字。
3. **第二與第三層執行門控**：`tools/pre-execute` 鉤子複核連線模式與語句類型；即使顯式設定 `readOnly: false`，所有寫入語句仍強制經 Fail-Closed `ctx.approval` 人工確認。
4. **有界查詢與串流匯出**：`sql_query` 未顯式指定 `LIMIT` 時自動附加 `defaultLimit`（預設 `200`）；大結果集由 `sql_export_csv` 串流寫入本機 CSV，僅向對話回傳前 10 列樣例。

## 3 分鐘上手

### 1. 安裝外掛

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

### 2. 設定 `cordis.patch.yml` 並驗證掛載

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

### 3. 裝完後第一句試試

重新啟動對應 profile 後，在對話中直接輸入：
> 用 `sql_list_connections` 列出可用資料庫連線，並用 `sql_inspect_schema` 檢視首個資料庫的資料表結構。

移除指令：`dsh plugin --profile <name> remove dsh-sqlbox`。

## 核心能力與安全邊界

| 工具名 | 權限 / 風險 | 安全機制與用途 |
| :--- | :--- | :--- |
| `sql_list_connections` | 唯讀 | 列出已設定的資料庫連線與方言（連線字串強制脫敏） |
| `sql_inspect_schema` | 唯讀 | 檢查資料表、欄位、主鍵與索引結構 |
| `sql_query` | 唯讀優先 / 可選審批寫入 | 執行 SQL 查詢，預設附加 `LIMIT 200`；唯讀模式攔截所有寫入語句 |
| `sql_explain` | 唯讀 | 取得查詢執行計畫以輔助慢查詢排查 |
| `sql_export_csv` | 唯讀查詢 + 本機串流寫入 | 串流匯出大結果集至指定 CSV 路徑，僅向對話回傳前 10 列樣例 |

- **連線本機 SQLite 無需 `dsh-keyseam`**：連線需帳密的 PostgreSQL / MySQL / ClickHouse 時，請先透過 `dsh-keyseam` 登錄憑證控制代碼。
- **完整參考**：詳見 [docs/configuration.md](docs/configuration.md) 與 [docs/family.md](docs/family.md)。

## 配置說明

| 鍵 | 類型 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 是否啟用 SQL 工作台工具集 |
| `readOnly` | `boolean` | `true` | 預設唯讀模式；關閉後寫入操作仍受 Fail-Closed `ctx.approval` 人工審批保護 |
| `defaultLimit` | `number` | `200` | `sql_query` 未顯式指定 `LIMIT` 時自動附加的列數上限 |

## 開發與授權

```bash
# 執行型別檢查、單元測試、G1-G8 靜態門禁與 11 語 README 同步校驗
pnpm run check
```

- **執行環境**：Node `^24.22.3 || >=26.13.1`，DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`
- **開源授權**：[Apache-2.0](LICENSE)

<!-- automd:footer -->
© PerryLink · Apache-2.0 · `dsh-sqlbox`
<!-- /automd:footer -->
