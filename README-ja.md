<div align="center">

# dsh-sqlbox

**DeepSeek Harness 向け読み取り専用優先マルチ DB SQL ワークベンチプラグイン**

`v0.1.3` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`（`0.4.1-alpha.1` PTC デフォルトモード対応） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-sql-workbench` · Zero native deps
<!-- /automd:compat -->

## 課題と位置づけ

Agent にデータベースを直接操作させると、意図しない書き込みや `ATTACH DATABASE` / `COPY ... TO PROGRAM` / セミコロン連結による読み取り制限バイパス、さらに平文接続文字列や大量行のコンテキスト流出が起きやすくなります。`dsh-sqlbox`（Cordis ID `perrylink-sql-workbench`）は Node 24 組み込みの `node:sqlite` と PostgreSQL / MySQL / ClickHouse / DuckDB 向け純 JS アダプタ契約を備えた**読み取り専用優先 SQL ワークベンチ**です。

- **ネイティブビルド不要**：ローカル SQLite は Node 24 の `node:sqlite` で即動作し、C++ ビルド環境や `dsh-keyseam` は不要です。
- **3 層 SQL バイパス防止ガード**：字句事前検査 + `tools/pre-execute` フック + 書き込みモード時のフェイルクローズ `ctx.approval`。
- **平文シークレットゼロと出力制限**：リモート認証情報は `dsh-keyseam`（`perrylinkSecret`）でホスト側注入し接続文字列を自動マスク。`sql_query` は既定で `LIMIT 200` を付与し、大量結果は `sql_export_csv` でストリーミング出力して先頭 10 行のみ返します。

## アーキテクチャとデータフロー

1. **接続と認証情報の分離**：ローカル SQLite または純 JS リモートアダプタ（`./contracts` 経由で拡張可能）を読み込み、リモート認証情報はホストメモリ上で `dsh-keyseam` が解決・注入します。
2. **第 1 層 字句事前検査**：`COPY ... TO PROGRAM`、`INTO OUTFILE`、`ATTACH DATABASE`、`LOAD_EXTENSION`、`;` 複文連結、および読み取り専用時の書き込みキーワードを静的に遮断します。
3. **第 2・3 層 実行ゲート**：`tools/pre-execute` で接続モードと文種別を再検証し、`readOnly: false` でも書き込み文は必ずフェイルクローズ `ctx.approval` を要求します。
4. **有界クエリとストリーミング出力**：`LIMIT` 省略時は `defaultLimit`（既定 `200`）を自動付与し、`sql_export_csv` は結果を CSV へストリーミング保存して先頭 10 行のプレビューのみ返却します。

## クイックスタート

### 1. インストール

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

### 2. `cordis.patch.yml` の設定と確認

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

### 3. インストール後の初回プロンプト

プロファイル再起動後、チャットで試してください：
> `sql_list_connections` で利用可能な DB 接続を一覧表示し、`sql_inspect_schema` で最初のデータベースのスキーマを確認して。

アンインストール：`dsh plugin --profile <name> remove dsh-sqlbox`。

## 主な機能とセキュリティ境界

| ツール名 | 権限 / リスク | セキュリティ機構と用途 |
| :--- | :--- | :--- |
| `sql_list_connections` | 読み取り専用 | 設定済み接続と方言を一覧表示（接続文字列は自動マスク） |
| `sql_inspect_schema` | 読み取り専用 | テーブル・列・主キー・インデックス構造を検査 |
| `sql_query` | 読み取り専用優先 / 承認付き書き込み | SQL 実行（既定 `LIMIT 200` 自動付与、読み取り専用時は書き込み拒否） |
| `sql_explain` | 読み取り専用 | クエリ実行計画を取得して遅延調査を支援 |
| `sql_export_csv` | 読み取りクエリ + ローカル出力 | 大量結果を CSV へストリーミング保存し先頭 10 行サンプルを返却 |

- **ローカル SQLite は `dsh-keyseam` 不要**：認証が必要な PostgreSQL / MySQL / ClickHouse は事前に `dsh-keyseam` へハンドル登録してください。
- **詳細リファレンス**：[docs/configuration.md](docs/configuration.md) および [docs/family.md](docs/family.md) を参照してください。

## 設定

| キー | 型 | 既定値 | 説明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | SQL ワークベンチツール群の有効 / 無効 |
| `readOnly` | `boolean` | `true` | 既定の読み取り専用モード（`false` 時も書き込みは `ctx.approval` 必須） |
| `defaultLimit` | `number` | `200` | `sql_query` で `LIMIT` 省略時に自動付与する最大行数 |

## 開発とライセンス

```bash
# 型チェック・単体テスト・G1-G8 ゲート・11 言語 README 同期を実行
pnpm run check
```

- **動作環境**：Node `^24.22.3 || >=26.13.1`、DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`
- **ライセンス**：[Apache-2.0](LICENSE)

<!-- automd:footer -->
© PerryLink · Apache-2.0 · `dsh-sqlbox`
<!-- /automd:footer -->
