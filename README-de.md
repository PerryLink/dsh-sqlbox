<div align="center">

# dsh-sqlbox

**SQL-Workbench für DSH: Integriertes SQLite ohne Build-Schritte, 3-stufiger Schutz und klarschriftfreie Injektion über `dsh-keyseam`**

> Entwickelt für Digital Staff Hub (DSH) `0.3.x / 0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-sql-workbench`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)

</div>

## Highlights

- **Sofort einsatzbereites SQLite unter Node 24**: nutzt das integrierte Modul `node:sqlite` ohne native Kompilierung und ohne `dsh-keyseam`-Abhängigkeit für lokale SQLite-Datenbanken.
- **3-stufiger SQL-Schutz**: lexikalische Vorprüfung (blockiert `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION` sowie verkettete `;`-Anweisungen), `tools/pre-execute`-Hook und Fail-Closed-Freigabe über `ctx.approval`.
- **Klarschriftfreie Zugangsdaten-Injektion**: für entfernte Datenbanken werden Zugangsdaten hostseitig über `dsh-keyseam` (`perrylinkSecret`) injiziert, sodass niemals Klartext an das Modell gelangt.
- **Streaming-CSV-Export**: `sql_export_csv` schreibt Daten per Stream in eine Datei und liefert dem Agenten nur eine 10-Zeilen-Stichprobe zurück.

## Schnellstart

Installiere das Plugin in deinem DSH-Profil:

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

Nach der Installation kannst du mit `sql_list_connections` oder `sql_inspect_schema` Verbindungen prüfen und lokale SQLite-Datenbanken standardmäßig schreibgeschützt abfragen.

## Enthaltene Werkzeuge

| Werkzeug | Zweck |
| --- | --- |
| `sql_list_connections` | Listet konfigurierte SQL-Verbindungen und ihren Status auf. |
| `sql_inspect_schema` | Zeigt Tabellen, Spalten, Typen und Indizes ohne Rohdaten-Dump. |
| `sql_query` | Führt begrenzte SQL-Abfragen mit aktiven Sicherheitsprüfungen aus. |
| `sql_explain` | Liefert den Ausführungsplan (`EXPLAIN`) zur Abfrageanalyse. |
| `sql_export_csv` | Exportiert Ergebnisse per Stream als CSV und gibt 10 Beispielzeilen zurück. |

## Konfiguration

| Schlüssel | Typ | Standard | Beschreibung |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Aktiviert oder deaktiviert das Plugin `dsh-sqlbox`. |
| `readOnly` | `boolean` | `true` | Erzwingt standardmäßig den Schreibschutz gegen versehentliche Änderungen. |
| `defaultLimit` | `number` | `200` | Standardmäßige maximale Zeilenanzahl für `sql_query`. |

Weitere Konfigurationsbeispiele findest du in [docs/configuration.md](docs/configuration.md).

## Treiberverträge & Sicherheit

- **Reine JS-Verträge (`./contracts`)**: definiert schlanke Schnittstellen für PostgreSQL, MySQL, ClickHouse und DuckDB ohne native Binärpakete.
- **Defense in Depth**: zusätzlich zu `readOnly: true` erfordert jede richtlinienabweichende Operation eine explizite `ctx.approval`-Freigabe (Fail-Closed), während Host-Geheimnisse verborgen bleiben.

## Entwicklung & Lizenz

```bash
pnpm run check
```

Führt Typprüfung, Build, Tests, `G1–G8`-Gates und die Synchronisationsprüfung aller 11 README-Dateien aus. Siehe Marktprofil in [docs/MARKET-en.md](docs/MARKET-en.md) und Lizenz in [LICENSE](LICENSE).
