<div align="center">

# dsh-sqlbox

**DeepSeek Harness를 위한 읽기 전용 우선 멀티 데이터베이스 SQL 워크벤치 플러그인**

`v0.1.3` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0` (`0.4.1-alpha.1` PTC 기본 모드 정렬) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-sql-workbench` · Zero native deps
<!-- /automd:compat -->

## 문제와 역할

에이전트가 데이터베이스를 직접 조회할 때는 실수로 데이터를 변경하거나 `ATTACH DATABASE` / `COPY ... TO PROGRAM` / 세미콜론 다중 쿼리로 읽기 전용을 우회하는 위험, 그리고 평문 연결 문자열이나 수만 행 결과가 모델 컨텍스트에 유입되는 문제가 자주 발생합니다. `dsh-sqlbox`(Cordis ID `perrylink-sql-workbench`)는 Node 24 내장 `node:sqlite`와 PostgreSQL / MySQL / ClickHouse / DuckDB용 순수 JS 어댑터 계약을 제공하는 **읽기 전용 우선 SQL 워크벤치**입니다.

- **네이티브 컴파일 제로**: 로컬 SQLite는 Node 24 내장 `node:sqlite`로 즉시 동작하며 C++ 빌드 도구나 `dsh-keyseam`이 필요 없습니다.
- **3계층 SQL 우회 방지 가드**: 어휘 사전 검사 + `tools/pre-execute` 훅 + 쓰기 모드 시 Fail-Closed `ctx.approval` 승인.
- **평문 자격 증명 제로 & 컨텍스트 제한**: 원격 DB 자격 증명은 `dsh-keyseam`(`perrylinkSecret`)을 통해 호스트 메모리에서 주입되고 연결 문자열은 자동 마스킹됩니다. `sql_query`는 기본 `LIMIT 200`을 추가하며 대용량 결과는 `sql_export_csv`로 스트리밍 저장 후 상위 10행만 반환합니다.

## 아키텍처 및 데이터 흐름

1. **연결 및 자격 증명 격리**: 로컬 SQLite 또는 순수 JS 원격 어댑터(`./contracts`로 확장 가능)를 로드하며, 원격 자격 증명은 호스트 메모리에서 `dsh-keyseam`이 주입하고 출력 연결 문자열을 마스킹합니다.
2. **1계층 어휘 사전 검사**: `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION`, `;` 다중 구문 및 읽기 전용 모드의 쓰기 키워드를 정적으로 차단합니다.
3. **2·3계층 실행 게이트**: `tools/pre-execute`가 연결 모드와 구문 유형을 재검증하며, `readOnly: false`에서도 모든 쓰기 쿼리는 Fail-Closed `ctx.approval`을 통과해야 합니다.
4. **제한 조회 및 스트리밍 내보내기**: `LIMIT` 생략 시 `defaultLimit`(`200`)를 자동 추가하며, `sql_export_csv`는 로컬 CSV에 스트리밍 기록 후 상위 10행 샘플만 대화에 반환합니다.

## 빠른 시작

### 1. 설치

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

### 2. `cordis.patch.yml` 설정 및 확인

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

### 3. 설치 후 첫 명령 예시

프로파일 재시작 후 대화창에 입력해 보세요:
> `sql_list_connections`로 사용 가능한 DB 연결을 나열하고 `sql_inspect_schema`로 첫 번째 데이터베이스 스키마를 확인해 줘.

제거 명령: `dsh plugin --profile <name> remove dsh-sqlbox`.

## 핵심 기능 및 보안 경계

| 도구 | 권한 / 위험 | 보안 메커니즘 및 용도 |
| :--- | :--- | :--- |
| `sql_list_connections` | 읽기 전용 | 설정된 DB 연결과 방언 목록 조회(연결 문자열 마스킹) |
| `sql_inspect_schema` | 읽기 전용 | 테이블, 컬럼, 기본 키 및 인덱스 구조 검사 |
| `sql_query` | 읽기 전용 우선 / 승인 쓰기 | SQL 실행(기본 `LIMIT 200` 자동 추가, 읽기 전용 시 쓰기 차단) |
| `sql_explain` | 읽기 전용 | 쿼리 실행 계획 조회로 느린 쿼리 진단 지원 |
| `sql_export_csv` | 읽기 조회 + 로컬 스트리밍 쓰기 | 대용량 결과를 CSV로 스트리밍 저장하고 상위 10행 샘플 반환 |

- **로컬 SQLite는 `dsh-keyseam` 불필요**: 인증이 필요한 PostgreSQL / MySQL / ClickHouse는 먼저 `dsh-keyseam`에 핸들을 등록하세요.
- **상세 문서**: [docs/configuration.md](docs/configuration.md) 및 [docs/family.md](docs/family.md)를 참고하세요.

## 설정

| 키 | 타입 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | SQL 워크벤치 도구 세트 활성화 여부 |
| `readOnly` | `boolean` | `true` | 기본 읽기 전용 모드(`false`여도 쓰기는 Fail-Closed `ctx.approval` 필수) |
| `defaultLimit` | `number` | `200` | `sql_query`에 `LIMIT`이 없을 때 자동 추가되는 최대 행 수 |

## 개발 및 라이선스

```bash
# 타입 검사, 단위 테스트, G1-G8 정적 게이트 및 11개 언어 README 동기화 검사
pnpm run check
```

- **실행 환경**: Node `^24.22.3 || >=26.13.1`, DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`
- **라이선스**: [Apache-2.0](LICENSE)

<!-- automd:footer -->
© PerryLink · Apache-2.0 · `dsh-sqlbox`
<!-- /automd:footer -->
