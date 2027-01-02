<div align="center">

# dsh-sqlbox

**Bancada SQL para DSH: SQLite nativo sem compilação, proteção em 3 camadas e injeção sem texto simples via `dsh-keyseam`**

> Desenvolvido para Digital Staff Hub (DSH) `0.3.x / 0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-sql-workbench`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## Destaques

- **SQLite pronto para uso no Node 24**: usa o módulo integrado `node:sqlite`, sem compilação nativa e sem exigir `dsh-keyseam` para bancos SQLite locais.
- **Proteção SQL em 3 camadas**: pré-verificação léxica (bloqueia `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION` e instruções encadeadas `;`), gancho `tools/pre-execute` e aprovação fail-closed via `ctx.approval`.
- **Injeção de credenciais sem texto simples**: para bancos remotos, credenciais são injetadas no host via `dsh-keyseam` (`perrylinkSecret`), mantendo segredos fora do contexto do modelo.
- **Exportação CSV em streaming**: `sql_export_csv` grava resultados em fluxo e devolve ao agente apenas uma amostra de 10 linhas.

## Início rápido

Instale o plugin no seu perfil DSH:

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

Após instalar, execute `sql_list_connections` ou `sql_inspect_schema` para inspecionar conexões e consultar bancos SQLite locais no modo somente leitura padrão.

## Ferramentas incluídas

| Ferramenta | Finalidade |
| --- | --- |
| `sql_list_connections` | Lista as conexões SQL configuradas e o status de cada destino. |
| `sql_inspect_schema` | Inspeciona tabelas, colunas, tipos e índices sem expor dados brutos. |
| `sql_query` | Executa consultas SQL com limite de linhas e guardas de segurança ativos. |
| `sql_explain` | Obtém o plano de execução (`EXPLAIN`) para análise de consultas. |
| `sql_export_csv` | Exporta resultados em streaming para CSV e retorna uma amostra de 10 linhas. |

## Configuração

| Chave | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Ativa ou desativa o plugin `dsh-sqlbox`. |
| `readOnly` | `boolean` | `true` | Impõe modo somente leitura por padrão para evitar gravações acidentais. |
| `defaultLimit` | `number` | `200` | Limite padrão de linhas retornadas por `sql_query`. |

Consulte [docs/configuration.md](docs/configuration.md) para detalhes completos das opções de conexão.

## Contratos de drivers e segurança

- **Contratos em JS puro (`./contracts`)**: fornece interfaces extensíveis para PostgreSQL, MySQL, ClickHouse e DuckDB sem acoplar binários nativos.
- **Defesa em profundidade**: combinado a `readOnly: true`, qualquer operação fora da política exige aprovação explícita em `ctx.approval` (fail-closed) e jamais expõe credenciais do host.

## Desenvolvimento e licença

```bash
pnpm run check
```

Executa checagem de tipos, build, testes unitários, portões `G1–G8` e validação de sincronização dos 11 arquivos README. Veja o resumo de mercado em [docs/MARKET-en.md](docs/MARKET-en.md) e a licença em [LICENSE](LICENSE).
