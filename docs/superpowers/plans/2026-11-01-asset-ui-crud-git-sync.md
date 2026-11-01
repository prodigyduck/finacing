# 자산 화면 편집 · git 동기화 구현 계획 (네이티브 실행)

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (네이티브 실행 확정, 2026-11-01)

**Goal**: 통합자산 화면에서 자산 행 CRUD → 옵시디언 파일 갱신 → git 자동 커밋·푸시 → 변동 이력 차트·기관별 그룹핑 상세 보기.

**Spec**: `docs/superpowers/specs/2026-11-01-asset-ui-crud-git-sync-design.md` (사용자 확정 완료)

**Architecture**: 백엔드 API가 단일 진실 원천(옵시디언 마크다운)에 쓰고 git 동기화. 프론트는 항상 API로 쓰기.

**Tech**: FastAPI + subprocess git / Vue3 + Vuetify + echarts / pytest, vitest

## Global Constraints

- 변형 API 전부 `x-api-key` 필수 (기존 verify_api_key 재사용)
- git 커밋 스코프는 `투자/` 폴더만 (`git add 투자/`)
- 파일 쓰기 성공 후 git 실패 시 파일 롤백 없음 — 응답에 git 결과 경고 포함
- 변형 엔드포인트는 모듈 레벨 `asyncio.Lock`으로 직렬화
- 마크다운 편집은 미대상 행·문서 구조 바이트 보존 (기존 writer 동작 승계)
- 커밋 전 `git status`로 병행 세션 변경 확인 — app.py, vite.config.ts, AssetOverview.vue 주의
- 백엔드 테스트는 `python3 -m pytest {경로} -p no:cacheprovider --no-cov -q` (전체 실행 금지 — 병행 세션 기존 실패 테스트 존재)
- 커밋 훅 우회: `SKIP_PRE_COMMIT_CHECK=1` + 커밋 메시지에 사유 (기존 관례 승계)

## Review Focus

1. **동시성**: 두 변형 요청 동시 → asyncio.Lock 직렬화 검증 (Task 4 테스트)
2. **git 충돌**: 원격에 신규 커밋 있는 상태에서 저장 → pull --rebase 후 push 성공 (Task 2 테스트, bare 원격 시나리오)
3. **부채 5셀**: 이자율 행 upsert/삭제가 자산 4셀과 독립 동작 (Task 1)
4. **빈 파일/빈 테이블**: 행 전부 삭제된 파일, 테이블 헤더만 있는 파일 편집 (Task 1)
5. **폴더 연결 모드 충돌**: assetsStore.connected 상태에서도 편집이 API 경로 사용 (Task 6 — 기능 동작, 수동 확인)

---

### Task 1: MarkdownTableWriter 일반화

**Files:**
- Create: `src/infrastructure/parsers/markdown_table_writer.py`
- Modify: `src/infrastructure/parsers/expected_asset_writer.py` (래퍼화)
- Test: `tests/unit/infrastructure/test_markdown_table_writer.py` (신규), 기존 `test_expected_asset_writer.py` 회귀

**Interfaces:**
- `TableRow` dataclass: name, institution, value, note (+ `LiabilityRow`: 여기에 interest_rate 추가)
- `upsert_rows(filepath: Path, rows: list, header: list[str]) -> int`
- `delete_row(filepath: Path, name: str) -> bool`
- header 파라미터로 4셀(자산)/5셀(부채) 모두 지원: 자산 `["자산명","기관","가치(원)","비고"]`, 부채 `["부채명","기관","잔액(원)","이자율(%)","비고"]`
- expected_asset_writer는 `upsert_rows(path, rows, header=ASSET_HEADER)` 위임, 공개 시그니처 유지

**Steps**: TDD — 실패 테스트(갱신/추가/헤더생성/삭제/5셀/미대상 보존/마지막 행 삭제) → 구현 → 기존 테스트 회귀 → 커밋 `feat: 마크다운 테이블 writer 일반화`

### Task 2: VaultGit 서비스

**Files:**
- Create: `src/infrastructure/git/__init__.py`, `src/infrastructure/git/vault_git.py`
- Test: `tests/unit/infrastructure/test_vault_git.py`

**Interfaces:**
- `@dataclass SyncResult: ok: bool, detail: str, committed: bool = False`
- `class VaultGit: __init__(vault_path: str = None, branch: str = None, push_enabled: bool = None)` — env `VAULT_PATH`/`VAULT_BRANCH`/`VAULT_PUSH_ENABLED` 기본값
- `sync_and_commit(message: str) -> SyncResult` — `git pull --rebase --autostash` → `git add 투자/` → `git diff --cached --quiet`로 스킵 판정 → commit → push. `git -C` subprocess, 타임아웃 15초. rebase 실패 시 `git rebase --abort` 후 SyncResult(ok=False)
- 파일 쓰기는 하지 않음(순수 git 조작) — 호출부 책임

**Test 시나리오** (tmp vault + tmp bare 원격, 네트워크 없음): 커밋 생성·push 반영 / 변화 없으면 committed=False·ok=True / 원격 신규 커밋 → pull --rebase 후 push 성공 / 원격 없음 → ok=False·detail 포함
**Steps**: TDD → 커밋 `feat: 옵시디언 볼트 git 동기화 서비스`

### Task 3: 변동 이력 스냅샷

**Files:**
- Create: `src/infrastructure/parsers/snapshot_history.py`
- Test: `tests/unit/infrastructure/test_snapshot_history.py`

**Interfaces:**
- `append_snapshot(asset_dir: Path, trigger: str) -> dict` — 현재 스냅샷 계산(AssetFileLoader+build snapshot 로직 재사용)해 `{date(ISO KST), trigger, totalAssets, netWorth, byType}` jsonl 1행 append
- `read_history(asset_dir: Path, limit: int = 365) -> list[dict]`

**Steps**: TDD → 커밋 `feat: 자산 변동 이력 스냅샷 기록`

### Task 4: 변형 엔드포인트 + 통합 파이프라인

**Files:**
- Modify: `src/presentation/app.py` (병행 세션 주의 — 편집 전 재독·git status 확인)
- Test: `tests/unit/presentation/test_app.py` (TestExpectedAssetsEndpoint 옆에 추가)

**Interfaces:**
- `ASSET_FILE_KEYS: dict[str, str]` — {현금예금: 현금예금.md, ...}, `LIABILITY_FILE_KEYS: dict[str, str]` — {신용대출: 부채/신용대출.md, ...}
- `PUT /api/v1/assets/{file_key}` 본문 `{rows: [{name, value, institution="-", note="", interestRate?}]}` → writer.upsert → append_snapshot → VaultGit.sync_and_commit → `{written, git: {ok, detail}}`. 부채 키엔 interestRate 필수
- `DELETE /api/v1/assets/{file_key}?name=` → delete_row → 동일 후처리 → `{deleted, git}`
- `POST /api/v1/assets/sync` → VaultGit만 → `{git}`
- `GET /api/v1/assets/history?limit=365`
- 기존 `POST /api/v1/expected-assets` 리팩터링: 동일 파이프라인 재사용(응답 스키마 하위호환 유지)
- `_mutation_lock = asyncio.Lock()` 모든 변형에 `async with`

**Test**: TestClient + `VAULT_PATH`/`OBSIDIAN_ASSET_PATH`를 tmp git 저장소로 monkeypatch. PUT 갱신/신규, DELETE, 동시 2요청 직렬화, 잘못된 file_key 422, git 성공 플래그
**Steps**: TDD → 커밋 `feat: 자산 행 CRUD API + git 자동 동기화`

### Task 5: 프론트 API·스토어

**Files:**
- Modify: `frontend/src/api/asset.ts`, `frontend/src/stores/asset.ts`
- Test: `frontend/src/api/asset.spec.ts` (신규), `frontend/src/stores/__tests__/asset.spec.ts` (기존 있으면 확장)

**Interfaces:**
- `upsertAssetRows(fileKey, rows)` → PUT, `deleteAssetRow(fileKey, name)` → DELETE, `syncVault()` → POST sync, `fetchAssetHistory(limit?)` → GET history
- store: `mutating: boolean`, 액션 `upsertRows/deleteRow` — API 호출 후 `fetchAssets()` 재실행, git.ok=false면 error에 경고 문구 설정(스냅바용)
**Steps**: TDD(vitest, axios mock) → 커밋 `feat: 자산 편집 API 클라이언트·스토어`

### Task 6: 상세 표 + 편집 다이얼로그

**Files:**
- Create: `frontend/src/components/asset/AssetDetailTable.vue`, `frontend/src/components/asset/AssetRowDialog.vue`
- Modify: `frontend/src/views/AssetOverview.vue` (API 스냅샷 소스에 유형·fileKey 매핑 추가)
- Test: `frontend/src/components/asset/AssetDetailTable.spec.ts`

**동작**: 유형별 v-expansion-panels, 각 패널 v-data-table(자산명·기관·가치·비고) + 기관별 소계 그룹 행 + 기관 필터 칩 + 행 수정/삭제(개별 confirm) + 패널 헤더 행 추가 버튼 → AssetRowDialog(v-text-field: 자산명·기관·가치·비고, 부채면 이자율). 저장 시 store 액션 → 성공 리프레시, git 경고 스낵바
**Steps**: 컴포넌트 테스트(렌더·다이얼로그 열림·save emit) → 구현 → 수동 브라우저 확인(Task 8에서) → 커밋 `feat: 통합자산 상세 표·행 편집 UI`

### Task 7: 변동 이력 차트

**Files:**
- Create: `frontend/src/components/asset/AssetHistoryChart.vue`
- Modify: `frontend/src/views/AssetOverview.vue` (NetWorthTrendChart 아래 "자산 변동 이력 (자동 기록)" 섹션)
- Test: `frontend/src/components/asset/AssetHistoryChart.spec.ts`

**동작**: echarts 라인 — 총자산·순자산 추이 + 유형별 스택 영역 토글. 소스 `/api/v1/assets/history`
**Steps**: 테스트(fetch mock→데이터 매핑) → 구현 → 커밋 `feat: 자산 변동 이력 차트`

### Task 8: 배포·마이그레이션·E2E

**Steps:**
1. `npm run test`(프론트 전체) + 백엔드 신규 테스트 전수 + `vue-tsc` 빌드
2. 프론트 `npm run build` → launchd 재시작(`launchctl kickstart -k gui/$(id -u)/com.prodigyduck.financing`)
3. **최초 마이그레이션**: `git -C ~/git/obsidian add 투자/ && git commit -m "feat: 투자/자산 폴더 버전 관리 시작 (Financing 화면 편집 연동)" && git push` (사용자 동의 완료)
4. 브라우저 E2E: 통합자산에서 행 1건 추가(예: 주식펀드 테스트 행→삭제 복원) → 옵시디언 파일 갱신·git 커밋·이력 차트 확인
5. 커밋 정리 + 사용자 보고

## Self-Review

- 스펙 커버: 쓰기 경로(T1,2,4)·자동 git(T2,4)·상세 3종(T6,7)·마이그레이션(T8) — 전부 대응. 이력.jsonl 파일명은 로더 매핑 밖이므로 파싱 무영향(T3).
- 타입 일贯성: fileKey는 백엔드 dict와 프론트 매핑 동일 키 사용(T4↔T6)
- Review Focus 5건이 T1(3,4), T2(2), T4(1), T6(5) 테스트로 각각 귀속
