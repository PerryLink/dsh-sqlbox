# dsh-sqlbox

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) | English

**Read-only-first multi-database SQL workbench for DeepSeek Harness: Node 24 `node:sqlite` plus pure-JS PG/MySQL/ClickHouse/DuckDB adapter contracts, a 3-layer SQL anti-bypass guard, secret-seam credential injection, and streaming CSV export.**

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` · Node `>=24.9.0 <25 || >=26.13.1` · Apache-2.0 · Zero runtime dependencies
<!-- /automd:compat -->

## Overview

`dsh-sqlbox` provides a read-only-first SQL workbench for DeepSeek Harness. It uses Node 24's built-in `node:sqlite` with zero native C++ compilation alongside pure-JS adapter contracts for PostgreSQL, MySQL, ClickHouse, and DuckDB, wrapped in a 3-layer SQL anti-bypass guard and redacted credential injection.

## Quick Start

1. Install the plugin:

```sh
dsh plugin --profile <profile> add dsh-sqlbox
```

2. Verify the Cordis registration (`perrylink-sql-workbench`):

```sh
# macOS / Linux
dsh --profile <profile> --dump-config | grep perrylink-sql-workbench
# Windows PowerShell
dsh --profile <profile> --dump-config | Select-String perrylink-sql-workbench
```

3. Try a read-only first prompt in chat (for example: *"Call `sql_list_connections`, inspect the schema of my SQLite database, and preview the first 10 rows"*). Local SQLite files work out of the box with zero `dsh-keyseam` setup; remote PostgreSQL/MySQL/ClickHouse connections use `dsh-keyseam` for credential injection. To uninstall, run `dsh plugin --profile <profile> remove dsh-sqlbox`.

## Core Capabilities

- **Zero native compilation**: Uses Node 24's built-in `node:sqlite` out of the box and exposes pure-JS adapter contracts for PostgreSQL, MySQL, ClickHouse, and DuckDB.
- **Five focused SQL tools**: Covers connection discovery, schema inspection, auto-limited queries (`LIMIT 200`), execution plans (`EXPLAIN`), and streaming CSV exports.
- **3-layer SQL anti-bypass guard**: Combines lexical pre-checks, a `tools/pre-execute` hook, and fail-closed `ctx.approval` when optional writes are enabled.
- **Zero plaintext credentials**: Injects credentials through `dsh-keyseam` (`perrylinkSecret`) and redacts connection strings in all tool outputs.

## How It Works

Every SQL call passes through a lexical pre-check that blocks dangerous constructs (`COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION`, semicolon statement stacking, and write keywords in read-only mode), followed by a `tools/pre-execute` hook. `sql_query` automatically applies `LIMIT 200`, while `sql_export_csv` streams large result sets directly to disk and returns only the first 10 sample rows.

## Commands, Tools & UI

| Tool | Permission / Risk | Purpose |
|---|---|---|
| `sql_list_connections` | Read-only | Lists configured database connections with redacted URIs |
| `sql_inspect_schema` | Read-only | Inspects tables, columns, primary keys, and indexes |
| `sql_query` | Read-only first / optional approved write | Runs SQL queries with automatic `LIMIT 200` |
| `sql_explain` | Read-only | Returns the query execution plan |
| `sql_export_csv` | Read-only query + local stream write | Streams large results to CSV and returns 10 sample rows |

## Configuration

Mount under row ID `perrylink-sql-workbench` in `cordis.patch.yml`. See [docs/configuration.md](docs/configuration.md) for full details.

```yaml
- insert:
    - id: perrylink-sql-workbench
      name: dsh-sqlbox
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```

## Security Boundaries, Permissions & Known Limitations

- **Read-only by default**: `readOnly: true` rejects all mutations and DDL. Even when disabled, writes require fail-closed `ctx.approval`.
- **Anti-bypass enforcement**: Blocks `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION`, and multi-statement `;` stacking.
- **Credential isolation**: Relies on `dsh-keyseam` (`perrylinkSecret`) so plaintext passwords never appear in prompts or tool outputs.
- **Filesystem scope**: Reads configured local databases and writes only to designated CSV export paths.

## Compatibility

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`
- **Node.js**: `>=24.9.0 <25 || >=26.13.1` (built-in `node:sqlite`)
- **Peer Dependencies**: `@deepseek-ai/cordis ^4.2.1`, `@deepseek-ai/dsh-tools >=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`

## Extensions & Advanced Usage

Import the `./contracts` subpath export to implement custom pure-JS drivers for PostgreSQL, MySQL, ClickHouse, or DuckDB while inheriting the built-in 3-layer SQL guard and redaction pipeline.

## FAQ

- **Why are the npm package and the repository both named `dsh-sqlbox`?**
  `dsh-sqlbox` is the published npm package name and `perrylink-sql-workbench` is the Cordis row ID; install using `dsh-sqlbox`.
- **Does SQLite require native C++ build tools?**
  No. It uses Node 24's built-in `node:sqlite` module directly.
- **How do I handle queries returning more than 200 rows?**
  Use `sql_export_csv` to stream the full result set to a local CSV file while previewing the first 10 rows in chat.

## Ecosystem & Interoperability

Integrates directly with `dsh-keyseam` for secret injection and pairs with finance and data analysis plugins across the PerryLink family. See the full 99-plugin catalog in [docs/family.md](docs/family.md).

## Development & License

- Local verification: `pnpm run check` (runs `typecheck`, `test`, and `gate`)
- License: Apache-2.0 (see [LICENSE](LICENSE))

<!-- automd:footer -->
© PerryLink · Apache-2.0 · [GitHub](https://github.com/PerryLink/dsh-sqlbox)
<!-- /automd:footer -->
