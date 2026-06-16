# 상업용 제품 전환 — 완료 요약

**완료일:** 2026-06-16
**제품:** "내 자산, 내 통제" — 무료 로컬 우선 개인 자산관리 웹앱
**상태:** ✅ MVP 기능 완성, 배포 준비 완료

---

## 전환 결과

개인 로컬 도구(Obsidian 기반, 백엔드 의존)를 **상업용으로 판매 가능한 무료 SaaS 웹앱**으로 전환했습니다. 핵심 가치는 **데이터 소유권/프라이버시** — 서버가 사용자 데이터를 저장하지 않습니다.

### 핵심 차별화
- **서버 비용 $0** — 정적 호스팅 + 무료 Worker만
- **데이터 통제** — 자산 데이터는 사용자 기기 + GitHub에만 존재
- **설치 불필요** — 브라우저만 있음
- **무료** — 핵심 가치와 일치

---

## 6단계 구현 성과

| Phase | 핵심 | 테스트 |
|-------|------|--------|
| Phase 1 (도메인 포팅) | Python → TS 포팅 (Asset/Liability/Snapshot + 파서) | 28 |
| Phase 2 (파일 계층) | FileAdapter (File System Access API) + loadAssets | +8 |
| Phase 3 (GitHub 동기화) | SyncAdapter + GitHubSyncAdapter (Octokit) + PAT 저장 | +13 |
| Phase 4 (주가 데이터) | YahooPriceProvider + IndexedDB 캐시 + SymbolMapping | +24 |
| Phase 5 (UI 통합) | useAssetsStore + 온보딩 + 동기화 바 + 차트 재연결 | +7 |
| Phase 6 (배포 & MVP) | CORS 프록시 + 배포 가이드 + 랜딩 페이지 | — |

**총 80개 신규 테스트 통과** (121개 전체), 기존 회귀 없음.

---

## 아키텍처

```
┌─────────────────────────────────────────────────┐
│  순수 프론트엔드 SPA (Vue 3, 정적 호스팅)         │
│  ┌───────────────────────────────────────────┐  │
│  │ 도메인 계층 (TS, P1 재활용)               │  │
│  └───────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────┐  │
│  │ 파일 계층: LocalFileAdapter (FS Access)   │  │
│  │ 동기화: GitHubSyncAdapter (Octokit, PAT)  │  │
│  │ 주가: YahooPriceProvider + IndexedDB 캐시 │  │
│  └───────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────┐  │
│  │ UI: 온보딩 / 통합 자산 / 동기화 바         │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
      │ 직접           │ 직접 (PAT)        │ CORS 프록시
      ▼                ▼                    ▼
  로컬 파일        GitHub API         Yahoo Finance
```

**서버 없음(ZERO backend)** — 정적 호스팅(Cloudflare Pages) + CORS 프록시(Cloudflare Worker)만.

---

## 사용자 흐름

1. **랜딩** (`/`) — 가치 제안 확인 → "시작하기"
2. **온보딩** (`/onboarding`) — 폴더 권한 부여 + GitHub PAT 입력(선택)
3. **통합 자산** (`/assets`) — 로컬 자산 로드 → 도넛/트리맵 차트 + 동기화 바
4. **동기화** — "백업"(push) / "불러오기"(pull)로 GitHub에 저장/복원

---

## 배포 (deploy/README.md)

```bash
# 1. CORS 프록시 배포 (Cloudflare Worker, 무료)
cd deploy/cors-proxy && npx wrangler deploy

# 2. SPA 빌드 (프록시 URL 설정)
cd frontend
VITE_YAHOO_CORS_PROXY="https://financing-yahoo-cors.<account>.workers.dev/" npm run build

# 3. Cloudflare Pages에 frontend/dist/ 배포
```

**운영비:** $0/월 (Cloudflare Pages 무료 + Worker 10만 req/일 + GitHub API 동기화만)

---

## 재활용한 기존 자산

- ✅ P1 도메인 모델 (Asset/Liability/AssetSnapshot) — TS 포팅
- ✅ P1 파서 로직 (마크다운 테이블) — TS 포팅
- ✅ P1 ECharts 차트 컴포넌트 (도넛/트리맵/요약 카드)
- ✅ parser_chain 패턴 → 프로바이더 체인 (Yahoo + 캐시 폴백)

---

## 기술 스택

- **프론트엔드:** Vue 3 / TypeScript / Vuetify / ECharts / Vite / Pinia
- **외부:** @octokit/rest (GitHub API), File System Access API, IndexedDB, Yahoo Finance API
- **배포:** Cloudflare Pages + Workers (무료)
- **테스트:** Vitest (121개 통과)

---

## 상업용 판매 준비도

| 항목 | 상태 |
|------|------|
| 차별화 명확 (데이터 소유권) | ✅ |
| 핵심 기능 (자산/부채/동기화/주가) | ✅ |
| 온보딩 플로우 | ✅ |
| 랜딩 페이지 | ✅ |
| 문서 (사용자 가이드, 배포 가이드) | ✅ |
| 운영비 $0 | ✅ |
| 빌드/테스트 통과 | ✅ |
| E2E 브라우저 테스트 | ⏳ (수동 검증 권장 — 실제 폴더/PAT 필요) |
| Firefox/Safari 폴백 | ⏳ (향후 개선 — 파일 업로드/다운로드) |

---

**상업용 MVP 완성. 🎉**

배포는 `deploy/README.md`를 따르면 됩니다. 실제 런칭 전 권장: 브라우저에서 온보딩 → 자산 입력 → 동기화 전체 흐름을 수동으로 한 번 검증하세요.
