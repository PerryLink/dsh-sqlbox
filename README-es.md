<div align="center">

# dsh-sqlbox

**Banco de trabajo SQL para DSH: SQLite integrado sin compilación, protección de 3 capas e inyección sin texto plano vía `dsh-keyseam`**

> Diseñado para Digital Staff Hub (DSH) `0.3.x / 0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-sql-workbench`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## Aspectos destacados

- **SQLite listo para usar con Node 24**: utiliza el módulo integrado `node:sqlite`, sin compilación nativa C/C++ ni dependencia de `dsh-keyseam` para bases de datos SQLite locales.
- **Protección SQL de 3 capas**: verificación léxica previa (bloquea `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION` y sentencias apiladas `;`), interceptación `tools/pre-execute` y aprobación fail-closed mediante `ctx.approval`.
- **Inyección de credenciales sin texto plano**: para bases de datos remotas, las contraseñas y tokens se inyectan en el lado del host a través de `dsh-keyseam` (`perrylinkSecret`), evitando que el modelo acceda a secretos en texto plano.
- **Exportación CSV por flujo**: `sql_export_csv` escribe resultados en streaming y devuelve al agente únicamente una muestra acotada de 10 filas para proteger el contexto.

## Inicio rápido

Instala el plugin en tu perfil de DSH:

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

Tras la instalación, ejecuta `sql_list_connections` o `sql_inspect_schema` para explorar las conexiones configuradas y consultar SQLite local en modo solo lectura por defecto.

## Herramientas integradas

| Herramienta | Función principal |
| --- | --- |
| `sql_list_connections` | Lista las conexiones SQL registradas y su estado de disponibilidad. |
| `sql_inspect_schema` | Inspecciona tablas, columnas, tipos e índices sin volcar datos sensibles. |
| `sql_query` | Ejecuta consultas SQL controladas con límite de filas y verificación de seguridad. |
| `sql_explain` | Devuelve el plan de ejecución (`EXPLAIN`) para diagnosticar rendimiento. |
| `sql_export_csv` | Exporta el resultado completo a CSV en streaming y retorna una muestra de 10 filas. |

## Configuración

| Clave | Tipo | Valor predeterminado | Descripción |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Habilita o deshabilita el plugin `dsh-sqlbox`. |
| `readOnly` | `boolean` | `true` | Fuerza el modo solo lectura por defecto para bloquear escrituras accidentales. |
| `defaultLimit` | `number` | `200` | Número máximo predeterminado de filas devueltas por `sql_query`. |

Consulta [docs/configuration.md](docs/configuration.md) para ver ejemplos completos de configuración de conexiones.

## Contratos de controladores y seguridad

- **Contratos JS puros (`./contracts`)**: define interfaces ligeras para integrar conectores de PostgreSQL, MySQL, ClickHouse y DuckDB sin acoplar binarios nativos al paquete principal.
- **Defensa en profundidad**: además de `readOnly: true`, toda escritura o operación fuera de política requiere aprobación explícita en `ctx.approval` (fail-closed) y nunca expone credenciales del host en salidas ni registros de error.

## Desarrollo y licencia

```bash
pnpm run check
```

Ejecuta verificación de tipos, compilación, pruebas unitarias, puertas `G1–G8` y sincronización de los 11 archivos README. Consulta la ficha de mercado en [docs/MARKET-en.md](docs/MARKET-en.md) y los términos de licencia en [LICENSE](LICENSE).
