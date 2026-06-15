# Commercial Product Transformation Design

**Date:** 2026-06-16
**Sub-project:** Commercial Product — "내 자산, 내 통제"
**Status:** Approved
**Parent:** Personal Asset Management Platform

---

## Overview

개인 로컬 자산관리 도구를 **상업용으로 판매 가능한 무료 SaaS 웹앱**으로 전환합니다. 핵심 가치는 **"내 데이터는 내가 통제"** — 서버가 사용자 데이터를 저장하지 않는 로컬 우선(local-first) 철학입니다. 기존 P1의 도메인 모델을 TypeScript로 포팅하여 재활용하고, 백엔드 의존성을 제거합니다.

---

## 1. Product Strategy

### 타겟 고객: B2C 개인 투자자
일반 개인이 자신의 자산(계좌, 부동산, 주식 등)을 관리.

### 핵심 차별화: 데이터 소유권/프라이버시
- Mint/YNAB/Toss와 달리 **서버에 데이터 저장 안 함**
- "내 데이터를 미끼로 과금하지 않는다"는 강력한 신뢰 신호

### 비즈니스 모델: 무료
- 핵심 가치(프라이버시)와 일치
- 비용 구조: 사용자 GitHub 토큰으로 동기화, 클라이언트에서 주가 API 직접 호출 → **서버 비용 0**

### 배포: 순수 프론트엔드 SPA
- 정적 호스팅만 (GitHub Pages / Cloudflare Pages, 비용 0)
- 서버 없음 (ZERO backend)

---

## 2. Architecture: 점진적 전환 — 도메인 보존, 인프라 교체

### 2-1. 전체 구조

```
┌─────────────────────────────────────────────────────────┐
│  순수 프론트엔드 SPA (Vue 3)                             │
│  ┌───────────────────────────────────────────────────┐  │
│  │ 도메인 계층 (TS 포팅, P1 재활용)                  │  │
│  │  - Asset, Liability, AssetSnapshot                │  │
│  │  - AssetTableParser, LiabilityTableParser         │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │ 파일 계층                                          │  │
│  │  - LocalFileAdapter (File System Access API)      │  │
│  │  - GitHubSyncAdapter (사용자 토큰, octokit/rest)   │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │ 외부 데이터 계층                                   │  │
│  │  - YahooPriceProvider (클라이언트 직접 호출)       │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │ UI 계층 (P1 재활용)                               │  │
│  │  - AssetOverview, 도넛/트리맵 차트                 │  │
│  └───────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
        │                           │
        ▼ (직접)                    ▼ (직접)
   로컬 파일 시스템            GitHub API (사용자 토큰)
   (사용자 선택 폴더)          (동기화만, 서버 중개 없음)

   Yahoo Finance API (클라이언트 직접 호출, 무료)
```

### 2-2. 핵심 원칙
1. **서버 없음** — 정적 호스팅만
2. **모든 처리 클라이언트** — 파일读写, 파싱, 주가 조회, 계산
3. **사용자 토큰 직접 사용** — GitHub 동기화는 사용자 PAT로 클라이언트에서 직접
4. **도메인 재활용** — P1의 `Asset`/`Liability`/`AssetSnapshot` + 파서 로직을 TS로 포팅

### 2-3. 브라우저 호환성
- File System Access API: Chrome/Edge (주요 타겟), Firefox/Safari는 파일 업로드/다운로드 폴백
- GitHub PAT: 모든 최신 브라우저

---

## 3. Data Layer — 로컬 파일 & GitHub 동기화

### 3-1. LocalFileAdapter (File System Access API)

```typescript
// frontend/src/infra/local/LocalFileAdapter.ts
class LocalFileAdapter {
  private dirHandle: FileSystemDirectoryHandle | null = null

  // 사용자가 폴더 권한 부여 (최초 1회)
  async requestPermission(): Promise<void> {
    this.dirHandle = await window.showDirectoryPicker()
  }

  // 자산 파일 읽기
  async readFile(relativePath: string): Promise<string> {
    const fileHandle = await this.dirHandle!.getFileHandle(relativePath)
    const file = await fileHandle.getFile()
    return file.text()
  }

  // 자산 파일 쓰기
  async writeFile(relativePath: string, content: string): Promise<void> {
    const fileHandle = await this.dirHandle!.getFileHandle(relativePath, { create: true })
    const writable = await fileHandle.createWritable()
    await writable.write(content)
    await writable.close()
  }

  // 권한 지속성 (IndexedDB에 dirHandle 저장)
  async persistHandle(): Promise<void> { /* IndexedDB */ }
  async restoreHandle(): Promise<boolean> { /* IndexedDB */ }
}
```

### 3-2. GitHubSyncAdapter (사용자 토큰 직접)

```typescript
// frontend/src/infra/github/GitHubSyncAdapter.ts
import { Octokit } from '@octokit/rest'

class GitHubSyncAdapter {
  private octokit: Octokit | null = null

  // 사용자가 PAT 입력 (로컬에만 저장, 서버 전송 X)
  authenticate(token: string): void {
    this.octokit = new Octokit({ auth: token })
  }

  // 자산 폴더 전체를 사용자 저장소에 푸시
  async push(files: Map<string, string>, repo: string, branch: string): Promise<void> {
    // Git Data API로 트리 기반 일괄 커밋
  }

  // 저장소에서 자산 폴더 풀
  async pull(repo: string, branch: string): Promise<Map<string, string>> {
    // octokit.repos.getContent로 폴더 순회
  }

  // 동기화 상태
  async getStatus(repo: string): Promise<{ ahead: number; behind: number }> { /* SHA 비교 */ }
}
```

### 3-3. 동기화 흐름
```
[로컬 편집] → LocalFileAdapter.writeFile()
   ↓
[동기화 버튼] → GitHubSyncAdapter.push() (사용자 PAT 직접)
   ↓
[다른 기기] → GitHubSyncAdapter.pull() → LocalFileAdapter.writeFile()
```

### 3-4. 보안/토큰 관리
- **PAT 저장:** `localStorage`에만 (절대 서버 전송 X)
- **토큰 권한:** `repo` 스코프만 (사용자 저장소读写 권한)
- **세션:** 로그아웃 시 `localStorage`에서 제거
- **권장:** fine-grained PAT(특정 저장소만) 사용 안내

---

## 4. Domain Porting (Python → TypeScript)

P1의 도메인 모델과 파서를 TS로 포팅. 로직 동일, 문법 변환.

### 4-1. 도메인 엔티티

```typescript
// frontend/src/domain/Asset.ts
export enum AssetType {
  Cash = 'cash', Stock = 'stock', RealEstate = 'real_estate',
  Bond = 'bond', Crypto = 'crypto', Insurance = 'insurance', Other = 'other',
}

export interface Asset {
  name: string
  type: AssetType
  value: number
  institution?: string
  description?: string
}

// 팩토리 + 검증 (frozen dataclass __post_init__ 대체)
export function createAsset(input: Asset): Asset {
  if (!input.name?.trim()) throw new Error('자산명은 비어있을 수 없습니다')
  if (input.value < 0) throw new Error('자산 가치는 음수일 수 없습니다')
  return { ...input }
}
```

```typescript
// frontend/src/domain/Liability.ts
export enum LiabilityType {
  Mortgage = 'mortgage', CreditLoan = 'credit_loan', CarLoan = 'car_loan',
  CreditCard = 'credit_card', StudentLoan = 'student_loan', Other = 'other',
}

export interface Liability {
  name: string
  type: LiabilityType
  value: number
  institution?: string
  interestRate?: number
  description?: string
}

export function createLiability(input: Liability): Liability { /* 검증 */ }
```

```typescript
// frontend/src/domain/AssetSnapshot.ts
export interface AssetSnapshot {
  totalAssets: number
  totalLiabilities: number
  netWorth: number
  assets: Asset[]
  liabilities: Liability[]
  snapshotDate: string
  warnings: string[]
}

export function buildSnapshot(
  assets: Asset[], liabilities: Liability[], warnings: string[] = []
): AssetSnapshot {
  const totalAssets = assets.reduce((sum, a) => sum + a.value, 0)
  const totalLiabilities = liabilities.reduce((sum, l) => sum + l.value, 0)
  return {
    totalAssets, totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    assets, liabilities,
    snapshotDate: new Date().toISOString().slice(0, 10),
    warnings,
  }
}
```

### 4-2. 파서

```typescript
// frontend/src/domain/AssetTableParser.ts
export function parseAssetTable(
  content: string, type: AssetType
): { assets: Asset[]; warnings: string[] } {
  const rows = extractTableRows(content)
  const assets: Asset[] = []
  const warnings: string[] = []
  for (const [name, institution, valueStr, description] of rows) {
    try {
      assets.push(createAsset({
        name: name.trim(), type,
        value: parseValue(valueStr),
        institution: institution.trim() || undefined,
        description: description.trim() || undefined,
      }))
    } catch (e) {
      warnings.push(`행 파싱 실패 (${name}): ${e}`)
    }
  }
  return { assets, warnings }
}

function parseValue(valueStr: string): number {
  const cleaned = valueStr.replace(/[,원]/g, '').trim()
  if (!cleaned) throw new Error('빈 값')
  return Number(cleaned)
}
```

### 4-3. 파일 로더

```typescript
// frontend/src/domain/AssetFileLoader.ts
export async function loadAllAssets(
  fileAdapter: FileAdapter
): Promise<{ assets: Asset[]; liabilities: Liability[]; warnings: string[] }> {
  const assets: Asset[] = []
  const liabilities: Liability[] = []
  const warnings: string[] = []

  for (const [filename, type] of ASSET_FILE_MAP) {
    try {
      const content = await fileAdapter.readFile(`자산/${filename}`)
      const { assets: parsed, warnings: w } = parseAssetTable(content, type)
      assets.push(...parsed); warnings.push(...w)
    } catch { /* 파일 없음 — 스킵 */ }
  }
  // 부채 폴더 동일 처리
  return { assets, liabilities, warnings }
}
```

### 4-4. 포팅 전략
- P1의 Python 테스트 케이스를 **동일하게** TS 테스트(Vitest)로 포팅 → 포팅 정확도 검증
- `Decimal`은 JS `number`로 (원화 정수 범위내, 정밀도 충분)
- `__post_init__` 검증은 팩토리 함수로 대체

---

## 5. Price Data Layer (클라이언트 직접)

### 5-1. YahooPriceProvider (브라우저 직접)

```typescript
// frontend/src/infra/price/YahooPriceProvider.ts
export interface PriceQuote {
  symbol: string
  price: number
  currency: string
  fetchedAt: string
  source: string
}

export async function fetchPrice(symbol: string): Promise<PriceQuote | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`
  try {
    const resp = await fetch(url)
    if (!resp.ok) return null
    const data = await resp.json()
    const meta = data.chart.result[0].meta
    return {
      symbol,
      price: meta.regularMarketPrice,
      currency: meta.currency || 'KRW',
      fetchedAt: new Date().toISOString(),
      source: 'yahoo',
    }
  } catch {
    return null  // 캐시 또는 "가격 정보 없음"
  }
}
```

### 5-2. 캐시 (IndexedDB)

```typescript
// frontend/src/infra/price/PriceCache.ts
const CACHE_MAX_AGE_MS = 60 * 60 * 1000  // 1시간

export async function getCachedPrice(symbol: string): Promise<PriceQuote | null> { /* IndexedDB */ }
export async function setCachedPrice(quote: PriceQuote): Promise<void> { /* IndexedDB */ }

export async function getFreshPrice(symbol: string): Promise<PriceQuote | null> {
  const cached = await getCachedPrice(symbol)
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < CACHE_MAX_AGE_MS) {
    return cached
  }
  const fresh = await fetchPrice(symbol)
  if (fresh) await setCachedPrice(fresh)
  return fresh
}
```

### 5-3. CORS 처리
Yahoo API는 브라우저 CORS를 허용하지 않을 수 있음:
- **MVP:** Cloudflare Workers 무료 CORS 프록시 (수십 줄, 비용 0)
- 차선: 공개 CORS 프록시(allorigins.win 등, 신뢰성 낮음)

---

## 6. Error Handling & Edge Cases

| 시나리오 | 대응 |
|----------|------|
| File System Access API 미지원 (Firefox/Safari) | 파일 업로드/다운로드 폴백 |
| GitHub 토큰 만료/권한 부족 | 재인증 안내, 읽기 전용 모드 |
| 동기화 충돌 (로컬 vs 원격) | 사용자 선택 (로컬 우선/원격 우선/수정 병합) |
| 주가 API 실패 (CORS/429) | 캐시 값 또는 "가격 정보 없음", 크롤링 폴백 |
| 브라우저 저장소 삭제 | GitHub pull로 복원 안내 |
| 오프라인 | 로컬 파일/캐시로 동작, 동기화/주가는 비활성 |

---

## 7. Testing Strategy (TDD)

| 계층 | 도구 | 테스트 |
|------|------|--------|
| 도메인 | Vitest | P1 Python 테스트와 동일 케이스 포팅 (Asset/Liability/Snapshot 검증, 파서) |
| 동기화 | Vitest (Octokit 모킹) | push/pull/getStatus |
| 주가 | Vitest (fetch 모킹) | fetchPrice 성공/실패, 캐시 만료 |
| 통합 | Vitest | 로컬 편집 → 동기화 → 복원 플로우 |

---

## 8. Implementation Priority

### Phase 1: 도메인 포팅 (TDD)
1. `Asset`, `Liability`, `AssetSnapshot` TS 포팅 + 테스트 (P1 케이스 재사용)
2. `AssetTableParser`, `LiabilityTableParser` 포팅 + 테스트

### Phase 2: 파일 계층 (TDD)
1. `LocalFileAdapter` (File System Access API) + 테스트
2. `AssetFileLoader` (파서 연동) + 테스트

### Phase 3: GitHub 동기화 (TDD)
1. `GitHubSyncAdapter` (Octokit 모킹) + 테스트
2. 동기화 상태/충돌 처리

### Phase 4: 주가 데이터 (TDD)
1. `YahooPriceProvider` (fetch 모킹) + 테스트
2. `PriceCache` (IndexedDB) + 테스트
3. CORS 프록시 배포

### Phase 5: UI 통합
1. P1 차트 컴포넌트 재활용
2. 파일/동기화/주가 UI 연결
3. 온보딩 (폴더 권한, PAT 입력)

### Phase 6: 배포 & MVP
1. 정적 호스팅 (Cloudflare Pages)
2. E2E 테스트
3. 랜딩 페이지 + 문서

---

## 9. Technical Constraints

- **프론트엔드:** Vue 3 / TypeScript / Vuetify / ECharts / Vite
- **새 의존성:** `@octokit/rest` (GitHub API), File System Access API (네이티브)
- **정적 호스팅:** Cloudflare Pages / GitHub Pages (비용 0)
- **CORS 프록시:** Cloudflare Workers (비용 0)
- **백엔드:** 없음 (제거)
- **브라우저:** Chrome/Edge 우선, Firefox/Safari 폴백

---

## 10. Success Criteria

### Functional
✅ 브라우저에서 로컬 자산 파일 직접读写
✅ GitHub PAT로 동기화 (서버 중개 없음)
✅ 클라이언트에서 주가 직접 조회
✅ P1 도메인/차트 재활용
✅ 오프라인 동작

### Non-functional
✅ 서버 비용 0 (정적 호스팅만)
✅ 사용자 데이터 서버 저장 X (프라이버시)
✅ 설치 불필요 (브라우저)
✅ 무료

### 상업용 판매 준비
✅ 차별화 명확 (데이터 소유권)
✅ 온보딩 플로우
✅ 랜딩 페이지
✅ 문서/가이드

---

## 11. Open Questions

**None** — 모든 요구사항이 브레인스토밍 중 명확화됨.

---

**Document End**
