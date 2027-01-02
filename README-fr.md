<div align="center">

# dsh-sqlbox

**Atelier SQL pour DSH : SQLite intégré sans compilation, garde-fous en 3 couches et injection sans texte clair via `dsh-keyseam`**

> Conçu pour Digital Staff Hub (DSH) `0.3.x / 0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-sql-workbench`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## Points forts

- **SQLite prêt à l'emploi sur Node 24** : s'appuie sur `node:sqlite` intégré, sans compilation native ni dépendance à `dsh-keyseam` pour les bases SQLite locales.
- **Garde-fou SQL en 3 couches** : pré-contrôle lexical (bloque `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION` et les requêtes empilées `;`), interception `tools/pre-execute` et approbation fail-closed via `ctx.approval`.
- **Injection d'identifiants sans texte clair** : pour les bases distantes, les secrets sont injectés côté hôte via `dsh-keyseam` (`perrylinkSecret`) sans jamais entrer dans le contexte du modèle.
- **Export CSV en flux** : `sql_export_csv` écrit les données en streaming et ne renvoie à l'agent qu'un échantillon de 10 lignes.

## Démarrage rapide

Installez le plugin dans votre profil DSH :

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

Après l'installation, appelez `sql_list_connections` ou `sql_inspect_schema` pour explorer vos connexions et interroger une base SQLite locale en lecture seule par défaut.

## Outils fournis

| Outil | Rôle principal |
| --- | --- |
| `sql_list_connections` | Liste les connexions SQL déclarées et leur état. |
| `sql_inspect_schema` | Inspecte tables, colonnes, types et index sans exposer de données brutes. |
| `sql_query` | Exécute des requêtes SQL bornées avec contrôles de sécurité actifs. |
| `sql_explain` | Retourne le plan d'exécution (`EXPLAIN`) pour l'analyse de performance. |
| `sql_export_csv` | Exporte le résultat en CSV en streaming et renvoie un échantillon de 10 lignes. |

## Configuration

| Clé | Type | Valeur par défaut | Description |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Active ou désactive le plugin `dsh-sqlbox`. |
| `readOnly` | `boolean` | `true` | Impose le mode lecture seule par défaut pour prévenir toute écriture accidentelle. |
| `defaultLimit` | `number` | `200` | Nombre maximal de lignes renvoyées par défaut par `sql_query`. |

Voir [docs/configuration.md](docs/configuration.md) pour les exemples détaillés de configuration.

## Contrats de pilotes et sécurité

- **Contrats JS purs (`./contracts`)** : fournit des contrats légers pour PostgreSQL, MySQL, ClickHouse et DuckDB sans embarquer de binaires natifs.
- **Défense en profondeur** : en plus de `readOnly: true`, toute opération hors politique passe par `ctx.approval` en mode fail-closed, sans jamais exposer les identifiants hôte.

## Développement et licence

```bash
pnpm run check
```

Exécute la vérification des types, le build, les tests, les portes `G1–G8` et la synchronisation des 11 README. Consultez la fiche marché [docs/MARKET-en.md](docs/MARKET-en.md) et la licence [LICENSE](LICENSE).
