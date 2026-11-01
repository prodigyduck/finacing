# 자산 화면 편집 · 옵시디언 git 동기화 · 통합자산 상세 보기 설계

**날짜**: 2026-11-01
**상태**: 승인 대기 (설계 질문 4건 사용자 확정 완료)
**관련 저장소**: `~/git/financing` (구현), `~/git/obsidian` (데이터 저장소)

## 1. 목표

현재 옵시디언 마크다운 파일에서만 읽어오던 자산 데이터를 **화면에서 직접 추가·수정·삭제**할 수 있게 하고, 그 결과가 **옵시디언 볼트 파일 + git(Github 원격)과 양방향 동기화**되도록 한다. 통합자산 화면은 유형별 전체 행 목록·기관별 그룹핑·변동 이력 차트를 제공한다.

## 2. 사용자 확정 결정 (2026-11-01)

| 결정 | 선택 |
|---|---|
| 쓰기 경로 | **백엔드 API** — 백엔드가 마크다운 파일에 쓰고 git 커밋·푸시. 폰/태블릿 등 폴더 연결 없이 모든 기기에서 동작 |
| git 반영 | **저장 시 자동** — 화면 저장 즉시 커밋+푸시, 커밋 메시지 자동 생성 |
| 상세 보기 | 유형별 전체 행 목록 + **변동 이력 차트** + **기관별 그룹핑** (3종 모두) |
| 개인정보 | `투자/자산/` 폴더의 GitHub 개인 저장소(prodigyduck/obsidian, private) 푸시 **동의** — 현재 이 폴더는 git 미추적 상태, 최초 1회 전체 커밋 필요 |

## 3. 아키텍처

```
[Vue 통합자산 화면]
  행 추가/수정/삭제 (다이얼로그)
        │ REST (x-api-key)
        ▼
[FastAPI 백엔드 :8012]
  PUT  /api/v1/assets/{fileKey}      ← 행 upsert (이름 기준)
  DELETE /api/v1/assets/{fileKey}    ← 행 삭제
  POST /api/v1/assets/sync           ← 수동 pull(복구용)
  GET  /api/v1/assets/history        ← 변동 이력 시계열
        │
        ├─ MarkdownTableWriter  → ~/git/obsidian/투자/자산/*.md 갱신
        ├─ SnapshotHistory      → 투자/자산/이력.jsonl 1행 append
        └─ VaultGit             → git add 투자/ → pull --rebase --autostash
                                  → commit → push (실패 시 경고만, 파일은 보존)
        ▼
[Obsidian 볼트] = [GitHub prodigyduck/obsidian (private)]
  (옵시디언 git 플러그인이 데스크톱에서 별도 커밋해도 pull --rebase로 병합)
```

**단일 진실 원천**: obsidian 볼트의 마크다운 파일. 화면·옵시디언·sallary 상여금 연동(기존 `POST /api/v1/expected-assets`) 모두 같은 파일을 향한다.

**브라우저 폴더 연결(File System Access) 경로**: 읽기 동기 용도로 유지하되, **쓰기는 항상 백엔드 API로 통일**한다. 폴더 연결 모드에서 편집 시에도 API를 호출하고 성공 후 스냅샷을 다시 불러온다.

## 4. 컴포넌트 설계

### 4.1 백엔드 — 마크다운 테이블 writer 일반화

기존 `expected_asset_writer.py`(기타자산.md 전용)를 일반화:

- `src/infrastructure/parsers/markdown_table_writer.py`
  - `upsert_rows(filepath, rows: list[TableRow]) -> int` — 이름(첫 셀) 기준 갱신, 없으면 테이블 끝에 추가, 테이블 없으면 헤더 생성. 미대상 행·문서 구조 바이트 보존 (기존 동작 승계)
  - `delete_row(filepath, name) -> bool`
  - `TableRow = (name, institution, value, note)` 4셀. 부채 파일(5셀: 이자율)은 `TableRow5` 별도 지원
- `expected_asset_writer.py`는 이 모듈 위의 얇은 래퍼로 리팩터링 (기존 API·테스트 유지)

### 4.2 백엔드 — VaultGit 서비스

- `src/infrastructure/git/vault_git.py`
  - 설정: `VAULT_PATH`(기본 `~/git/obsidian`), `VAULT_BRANCH`(기본 `main`), `VAULT_PUSH_ENABLED`(기본 true) — env로 재정의
  - `sync_and_commit(message: str) -> SyncResult`
    1. `git pull --rebase --autostash`(원격에 옵시디언 플러그인 커밋이 있을 수 있으므로 항상 먼저)
    2. `git add 투자/` (스코프 제한 — `.obsidian/workspace.json` 등 무관 파일 커밋 방지)
    3. 스테이지 변화 없으면 skip, 있으면 `git commit -m message`
    4. `git push`
  - 실패 처리: 각 단계 예외 시 `SyncResult(ok=False, detail=...)` 반환 — **파일 쓰기는 롤백하지 않고** 경고로 전달(다음 저장 또는 수동 sync에서 회복)
  - `git -C {vault}` subprocess 사용, 타임아웃 15초

### 4.3 백엔드 — 변동 이력 스냅샷

- 파일: `~/git/obsidian/투자/자산/이력.jsonl` (로더가 읽는 매핑 파일이 아니므로 파싱 영향 없음)
- 변형 API(PUT/DELETE, 기존 expected-assets 포함) 성공 시마다 1행 append:
  `{"date": "2026-11-01T20:31:00+09:00", "trigger": "주식펀드", "totalAssets": ..., "netWorth": ..., "byType": {"현금/예금": ..., ...}}`
- `GET /api/v1/assets/history?limit=365` → jsonl 파싱해 배열 반환

### 4.4 백엔드 — 엔드포인트

- `fileKey` 화이트리스트 = 로더의 파일 맵에서 `.md` 제외한 키:
  자산: `현금예금` `주식펀드` `부동산` `채권` `암호화폐` `보험연금` `기타자산`
  부채: `신용대출` `주택담보` `자동차할부` `신용카드` `학자금대출` `기타부채` (경로 `부채/{key}`)
- `PUT /api/v1/assets/{fileKey}` 본문 `{rows: [{name, institution, value, note, interestRate?}]}` — upsert 후 스냅샷 append + git. 응답 `{written, git: SyncResult}`
- `DELETE /api/v1/assets/{fileKey}?name=...` — 행 삭제 후 동일 후처리. 응답 `{deleted, git}`
- 기존 `POST /api/v1/expected-assets`는 내부적으로 PUT 파이프라인 재사용
- 모든 변형 엔드포인트 `x-api-key` 필수(기존 패턴)

### 4.5 프론트 — 통합자산 화면 (AssetOverview.vue 확장)

1. **요약 카드 + 도넛/트리맵** (기존 유지)
2. **유형별 상세 표** (신규 `AssetDetailTable.vue`)
   - 유형(파일)별 확장 패널, 각 행: 자산명·기관·가치·비고(말줄임+툴팁)
   - **기관별 그룹핑**: 기관열 기준 그룹 소계 표시, 기관 필터 칩
   - 행 액션: 수정(연필)·삭제(휴지통), 패널 헤더에 행 추가 버튼
   - 편집 다이얼로그(`AssetRowDialog.vue`): 자산명·기관·가치(원)·비고 필드, 부채 파일이면 이자율 추가. 저장 → `PUT /api/v1/assets/{fileKey}` → 스냅샷 리프레시
   - 삭제는 confirm 다이얼로그 후 DELETE
3. **변동 이력 차트** (신규 `AssetHistoryChart.vue`, echarts 라인 차트)
   - 총자산·순자산 추이 + 유형별 스택 영역(옵션 토글), `/api/v1/assets/history` 소스
   - 기존 `NetWorthTrendChart`(투자.md 수동 시계열)과 별도 섹션으로 병치 — 소스가 다름을 표시
4. **API 클라이언트** (`src/api/asset.ts` 확장): `upsertAssetRows`, `deleteAssetRow`, `syncVault`, `fetchAssetHistory` — 금액 number 정규화 재사용
5. **상태** (`stores/asset.ts` 확장): `mutating` 플래그, 액션에서 API 호출 후 `fetchAssets()` 재실행. git 실패 경고는 스낵바로 표시(파일은 반영됨, 나중에 동기화 버튼으로 회복 — SyncBar에 "서버 동기화" 버튼 추가)

### 4.6 폰·타블릿 접근

이미 8012 포트가 테일스케일(100.100.153.74)로 서빙 중 — 별도 작업 없음. API 키는 프라이빗 네트워크 전제(기존 방침 승계).

## 5. 최초 1회 마이그레이션

`투자/자산/` 폴더가 git 미추적 상태이므로 구현 완료 후 최초 커밋·푸시 1회 수행:
```
git -C ~/git/obsidian add 투자/ && git commit -m "feat: 투자/자산 폴더 버전 관리 시작 (Financing 화면 편집 연동)" && git push
```
(사용자가 2026-11-01 원격 푸시에 동의함)

## 6. 오류 처리

| 상황 | 동작 |
|---|---|
| 파일 쓰기 성공, git 실패 | 200 + `git.ok=false` 경고 → 화면 스낵바 "옵시디언 동기화 실패, 나중에 재동기화" |
| pull 충돌(rebase 실패) | 同上 — `git rebase --abort` 후 경고. 수동 해결 안내 |
| 동시 편집(요청 직렬화) | 백엔드에 간단한 `asyncio.Lock` — 변형 API 전체 직렬화 |
| 잘못된 fileKey | 422 |
| value 음수/비숫자 | 422 (pydantic 검증) |

## 7. 테스트 전략

- **writer 일반화**: tmp 폴더 픽스처 — upsert(갱신/추가/헤더생성)·삭제·5셀 부채·미대상 행 보존. 기존 expected_asset_writer 테스트 회귀
- **VaultGit**: tmp에 `git init` + bare 원격으로 push/pull/스킵/실패 시나리오 (네트워크 없이)
- **엔드포인트**: TestClient + `VAULT_PATH`/`OBSIDIAN_ASSET_PATH` monkeypatch → 실제 tmp git 저장소에 반영 검증
- **프론트**: api 모듈(모킹 axios)·스토어 액션·AssetDetailTable 렌더/다이얼로그 상호작용(vitest)
- **E2E**: 배포 후 브라우저에서 행 추가 → 실제 볼트 파일·GitHub 커밋 확인

## 8. 비범위 (명시적 제외)

- 가격 자동 조회(YahooPriceProvider)와 편집 결과의 자동 재평가 — 기존 폴더 연결 모드 기능 그대로
- 투자.md(수동 시계열) 자동 기록 — 이력.jsonl이 자동 기록 담당, 투자.md는 수동 유지
- 다중 사용자·인증 체계 (개인 로컬 서비스 전제 유지)
