# Financing — 내 자산, 내 통제

무료 **로컬 우선(local-first)** 개인 자산 관리 웹앱. 회원가입 없이, 자산 데이터는 회원님의 기기와 GitHub 저장소에만 저장됩니다. 서버는 사용자 데이터를 저장하지 않습니다.

> 차별화: 데이터 소유권/프라이버시 · 무료 · 설치 불필요 · GitHub 동기화

---

## ✨ 주요 기능

- **통합 자산 현황** — 7종 자산(현금/예금·주식/펀드·부동산·채권·암호화폐·보험/연금·기타)과 6종 부채를 한 화면에서
- **시각화** — 도넛 차트(자산 구성) + 트리맵(자산 분포) + 총자산/부채/순자산 요약 카드
- **로컬 파일** — Obsidian 마크다운 테이블로 자산 관리, File System Access API로 직접读写
- **GitHub 동기화** — 본인 PAT로 다른 기기와 백업/동기화 (서버 중개 없음)
- **실시간 주가** — Yahoo Finance에서 주식/펀드 현재가를 직접 조회 (IndexedDB 캐시)
- **크로스 브라우저** — Chrome/Edge(폴더 직접 접근), Firefox/Safari(폴더 업로드 폴백)

---

## 🚀 시작하기

### 로컬 개발

```bash
cd frontend
npm install
npm run dev      # http://localhost:5180
```

브라우저에서 `http://localhost:5180` → **온보딩**에서 자산 폴더 선택 → 바로 사용.

### 빌드

```bash
cd frontend
VITE_YAHOO_CORS_PROXY="https://your-cors-proxy.workers.dev/" npm run build
# 결과: frontend/dist/ (정적 파일)
```

### 배포

`deploy/README.md` 참조 — Cloudflare Pages(정적 호스팅) + Cloudflare Worker(CORS 프록시). **운영비 $0/월**.

---

## 🏗 아키텍처

순수 프론트엔드 SPA — **서버 없음(ZERO backend)**.

```
┌─────────────────────────────────────────────┐
│  Vue 3 SPA (정적 호스팅)                      │
│  domain/    → Asset/Liability/Snapshot + 파서 │
│  infra/     → FileAdapter / SyncAdapter /     │
│               PriceProvider / 캐시             │
│  views/     → Landing / Onboarding / Assets   │
└─────────────────────────────────────────────┘
      │ 직접          │ 직접(PAT)       │ CORS 프록시
      ▼               ▼                  ▼
  로컬 파일       GitHub API       Yahoo Finance
```

자세한 설계는 `docs/superpowers/specs/2026-06-16-commercial-product-design.md`.

---

## 📁 자산 파일 형식

자산은 마크다운 테이블로 관리합니다. `docs/USER_GUIDE.md` 참조.

```markdown
# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
```

---

## 🧪 테스트

```bash
cd frontend
npm test         # 127개 단위 테스트
npm run build    # 빌드 검증
```

---

## 📚 문서

- [사용자 가이드](docs/USER_GUIDE.md) — 자산 파일 형식, 심볼 매핑, 동기화
- [배포 가이드](deploy/README.md) — Cloudflare Pages + Worker 배포
- [상업용 전환 완료 요약](docs/COMMERCIAL_PRODUCT_COMPLETE.md) — 6단계 구현 성과
- [설계 스펙](docs/superpowers/specs/) — 단계별 상세 설계 문서

---

## 🔒 프라이버시

- 자산 데이터는 **서버에 전송되지 않습니다**
- GitHub PAT는 `localStorage`에만 저장 (절대 백엔드로 전송 X)
- 브라우저가 GitHub API에 직접 호출 (사용자 저장소만 접근)
- fine-grained PAT(특정 저장소만) 사용 권장

---

## 🛠 기술 스택

**프론트엔드:** Vue 3 · TypeScript · Vuetify · ECharts · Pinia · Vite
**외부 API:** @octokit/rest (동적 로드) · File System Access API · IndexedDB · Yahoo Finance
**배포:** Cloudflare Pages + Workers (무료 티어)

> **레거시:** 이 저장소는 과거 Python/FastAPI 백엔드 투자 대시보드에서 출발했습니다. 백엔드 코드(`src/`, `tests/`)는 기존 대시보드(`/dashboard`)용으로 보존되어 있으며, 상업용 제품은 프론트엔드(`frontend/`)만 사용합니다.
