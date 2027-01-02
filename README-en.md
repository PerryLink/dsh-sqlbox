<div align="center">

# dsh-sqlbox

**Read-Only-First Multi-Database SQL Workbench Plugin for DeepSeek Harness**

`v0.1.3` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0` (aligned with `0.4.1-alpha.1` PTC default mode) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-sql-workbench` · Zero native deps
<!-- /automd:compat -->

## Why dsh-sqlbox

Letting an agent query databases directly introduces two recurring hazards: accidental mutations or read-only bypasses (`ATTACH DATABASE`, `COPY ... TO PROGRAM`, stacked `;` statements), and leaking plaintext connection strings or tens of thousands of rows into model context. `dsh-sqlbox` (Cordis ID `perrylink-sql-workbench`) is a **read-only-first multi-database SQL workbench** for DeepSeek Harness built on Node 24's native `node:sqlite` with pure-JS adapter contracts for PostgreSQL, MySQL, ClickHouse, and DuckDB.

- **Zero native compilation**: Local SQLite files run directly on Node 24 `node:sqlite`—no C++ build toolchain and no `dsh-keyseam` required for local SQLite.
- **3-layer SQL anti-bypass guard**: Lexical pre-check + `tools/pre-execute` hook + optional fail-closed `ctx.approval` for write mode.
- **Zero plaintext secrets & bounded context**: Remote DB credentials resolve via `dsh-keyseam` (`perrylinkSecret`) in host memory with auto-redacted connection strings; `sql_query` appends `LIMIT 200` by default while `sql_export_csv` streams large results to disk and returns only a 10-row sample.

## Architecture & Flow

1. **Connection & credential isolation**: Loads local SQLite or pure-JS remote adapters (extensible via `./contracts` for PostgreSQL, MySQL, ClickHouse, and DuckDB); remote credentials resolve in host memory through `dsh-keyseam` and connection strings are redacted in all outputs.
2. **Layer 1 lexical pre-check**: Statically blocks `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION`, `;` stacked statements, and write keywords under read-only mode.
3. **Layers 2 & 3 execution gates**: `tools/pre-execute` re-validates connection mode and statement class; even with `readOnly: false`, every mutating query still requires fail-closed `ctx.approval`.
4. **Bounded query & streaming export**: `sql_query` appends `defaultLimit` (`200`) whenever `LIMIT` is omitted; `sql_export_csv` streams large result sets to a local CSV file and returns only the first 10 rows to chat.

## Quickstart

### 1. Install

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

### 2. Configure `cordis.patch.yml` & Verify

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

### 3. First Prompt After Install

Restart the profile, then run in chat:
> Use `sql_list_connections` to list available database connections and `sql_inspect_schema` to inspect the first database schema.

To uninstall: `dsh plugin --profile <name> remove dsh-sqlbox`.

## Capabilities & Security Boundaries

| Tool | Access / Risk | Security Mechanism & Purpose |
| :--- | :--- | :--- |
| `sql_list_connections` | Read-only | List configured database connections and dialects (connection strings redacted) |
| `sql_inspect_schema` | Read-only | Inspect tables, columns, primary keys, and indexes |
| `sql_query` | Read-only first / opt-in approved write | Execute SQL queries with automatic `LIMIT 200`; blocks writes when read-only |
| `sql_explain` | Read-only | Retrieve query execution plans for slow-query diagnostics |
| `sql_export_csv` | Read-only query + local stream write | Stream large result sets to CSV and return a 10-row sample to chat |

- **Local SQLite needs no `dsh-keyseam`**: For password-protected PostgreSQL, MySQL, or ClickHouse connections, register credential handles in `dsh-keyseam` first.
- **Full reference**: See [docs/configuration.md](docs/configuration.md) and [docs/family.md](docs/family.md).

## Configuration

| Key | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Enable or disable the SQL workbench toolset |
| `readOnly` | `boolean` | `true` | Default read-only mode; even when disabled, writes still require fail-closed `ctx.approval` |
| `defaultLimit` | `number` | `200` | Row limit appended automatically when `sql_query` omits `LIMIT` |

## Development & License

```bash
# Run typecheck, unit tests, G1-G8 static gate, and 11-language README sync
pnpm run check
```

- **Runtime**: Node `^24.22.3 || >=26.13.1`, DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`
- **License**: [Apache-2.0](LICENSE)

<!-- automd:footer -->
© PerryLink · Apache-2.0 · `dsh-sqlbox`
<!-- /automd:footer -->
