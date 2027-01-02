# SQL Workbench (`dsh-sqlbox`)

Read-only-first multi-database SQL workbench for DeepSeek Harness: built-in Node 24 `node:sqlite` plus pure-JS PostgreSQL, MySQL, ClickHouse, and DuckDB adapter contracts, 3-layer SQL anti-bypass guard, `dsh-keyseam` zero-plaintext credential injection, and streaming CSV export.

## Trust & Resource Footprint

| Dimension | Specification |
| :--- | :--- |
| Model tool overhead | **5 focused SQL tools** (`sql_list_connections`, `sql_inspect_schema`, `sql_query`, `sql_explain`, `sql_export_csv`) |
| Zero native compilation | Uses Node 24 built-in `node:sqlite` directly—no C++ toolchain or `postinstall` scripts |
| 3-layer anti-bypass guard | Lexical pre-check + `tools/pre-execute` hook + optional fail-closed `ctx.approval` for writes |
| Zero plaintext credentials | Remote DB credentials resolve via `dsh-keyseam` (`perrylinkSecret`) in host memory; connection strings are auto-redacted |
| Bounded context output | `sql_query` appends `LIMIT 200` by default; `sql_export_csv` streams large result sets to disk and returns only a 10-row preview |

## Why Use a Guarded SQL Workbench

- **Read-only by default**: `readOnly: true` blocks writes, DDL, `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION`, and stacked multi-statement `;` queries.
- **Zero-friction SQLite + multi-DB contracts**: Inspect local SQLite files without installing `dsh-keyseam`; plug in pure-JS PostgreSQL, MySQL, ClickHouse, or DuckDB adapters via `./contracts`.
- **Context-safe exports**: Automatic row limits and streaming CSV exports keep large tables out of prompt context.

## Quick Install

### Option 1: DSH Official Market (Recommended)

Open **Discover** in DeepSeek Harness, search for `dsh-sqlbox` or `SQL Workbench`, click **Install**, and restart the profile when prompted.

### Option 2: CLI

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

## Minimal Configuration (`cordis.patch.yml`)

```yaml
- insert:
    - id: perrylink-sql-workbench
      name: dsh-sqlbox
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```

After restarting the profile, ask your agent to run `sql_list_connections` and `sql_inspect_schema` on the first database.

## Core Configuration

| Key | Default | Description |
| :--- | :--- | :--- |
| `enabled` | `true` | Enable or disable the SQL workbench toolset |
| `readOnly` | `true` | Default read-only mode; even when disabled, writes still require fail-closed `ctx.approval` |
| `defaultLimit` | `200` | Row limit appended automatically when `sql_query` omits `LIMIT` |

## Security & Privacy Boundaries

- **Static lexical blocking**: Blocks `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION`, and `;` stacked statements before reaching any database driver.
- **Fail-closed write approval**: When `readOnly: false` is explicitly configured, every mutating query still requires host `ctx.approval` and aborts if approval is unavailable or denied.
- **Zero plaintext secrets**: Remote credentials are injected in host memory through `dsh-keyseam`, connection strings are redacted in tool outputs, and disk access is scoped strictly to configured data sources and explicit CSV export paths.
