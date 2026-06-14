# Multi-Trend Visualization Design

**Date:** 2026-06-14
**Author:** Claude Brainstorming Session
**Status:** Approved

---

## Overview

대시보드에서 다양한 옵션으로 트렌드를 조회하고 비교할 수 있는 UI/UX 시스템 설계입니다. 사용자는 여러 데이터 소스(전체 포트폴리오, 개별 계좌)를 선택하고 추가하여 모달 내 격자 레이아웃으로 비교할 수 있습니다.

---

## 1. Architecture

### 1-1. Component Structure

```
Dashboard.vue (메인)
├─ TrendFilter.vue (필터 컴포넌트)
│  ├─ PeriodSelector (기간: 3M, 6M, 1Y, All)
│  ├─ ChartTypeSelector (차트 타입: Line, Area, Candlestick)
│  └─ SourceSelector (데이터 소스 드롭다운 + Add 버튼)
├─ PortfolioChart.vue (메인 차트)
└─ ComparisonModal.vue (비교 모달)
   └─ MultiChartGrid.vue (격자 레이아웃)
      └─ PortfolioChart.vue x N (각 비교 항목)
```

### 1-2. Data Flow

```
User Action: Select source → Click Add
    ↓
Add to comparisonSources array (Pinia store)
    ↓
Enable "Open Comparison" button
    ↓
Click → Open modal
    ↓
MultiChartGrid renders N charts
    ↓
Each chart independently loads data
```

### 1-3. State Management (Pinia Store)

**File:** `frontend/src/stores/trend.ts`

```typescript
interface ComparisonSource {
  id: string
  name: string
  type: 'portfolio' | 'account'
}

interface TrendState {
  period: '3M' | '6M' | '1Y' | 'All'
  chartType: 'line' | 'area' | 'candlestick'
  mainSource: 'portfolio' | string  // 'portfolio' or account ID
  comparisonSources: ComparisonSource[]
  isComparisonMode: boolean
}

export const useTrendStore = defineStore('trend', {
  state: (): TrendState => ({
    period: '3M',
    chartType: 'line',
    mainSource: 'portfolio',
    comparisonSources: [],
    isComparisonMode: false,
  }),

  actions: {
    addComparisonSource(source: ComparisonSource) {
      if (this.comparisonSources.length >= 8) return
      if (this.comparisonSources.some(s => s.id === source.id)) return
      this.comparisonSources.push(source)
    },

    removeComparisonSource(id: string) {
      this.comparisonSources = this.comparisonSources.filter(s => s.id !== id)
    },

    openComparison() {
      this.isComparisonMode = true
    },

    closeComparison() {
      this.isComparisonMode = false
    },
  },
})
```

---

## 2. Component Specifications

### 2-1. TrendFilter.vue

**Purpose:** 기간, 차트 타입, 데이터 소스를 선택하는 필터 컴포넌트

**Layout:**
```
┌─────────────────────────────────────────────────────────┐
│ [3M] [6M] [1Y] [All]    [📊] [📈] [📉]                   │
├─────────────────────────────────────────────────────────┤
│ 비교할 데이터 추가 [드롭다운 ▼]  [+ 추가]    [2개 선택됨]  │
└─────────────────────────────────────────────────────────┘
```

**Props:**
```typescript
interface Props {
  availableSources: Array<{id: string, name: string, disabled?: boolean}>
}
```

**Emits:**
```typescript
interface Emits {
  (e: 'update:period', value: '3M' | '6M' | '1Y' | 'All'): void
  (e: 'update:chartType', value: 'line' | 'area' | 'candlestick'): void
  (e: 'addSource', source: ComparisonSource): void
}
```

**Behavior:**
- 기간 선택 시 `period` state 업데이트
- 차트 타입 선택 시 `chartType` state 업데이트
- 소스 선택 후 "+" 클릭 시 `addSource` emit
- 동일 소스 중복 방지
- 최대 8개 제한

---

### 2-2. ComparisonModal.vue

**Purpose:** 비교 모달 컨테이너

**Layout:**
```
┌─────────────────────────────────────────┐
│ ← 비교 보기                      [X]     │
├─────────────────────────────────────────┤
│                                         │
│  ┌──────────┐  ┌──────────┐           │
│  │ 전체     │  │ 계좌A    │           │
│  │ [차트]   │  │ [차트]   │           │
│  └──────────┘  └──────────┘           │
│                                         │
│  ┌──────────┐  ┌──────────┐           │
│  │ 계좌B    │  │ 계좌C    │           │
│  │ [차트]   │  │ [차트]   │           │
│  └──────────┘  └──────────┘           │
│                                         │
├─────────────────────────────────────────┤
│ [전체 ×] [계좌A ×] [계좌B ×] [계좌C ×] │
└─────────────────────────────────────────┘
```

**Props:**
```typescript
interface Props {
  isOpen: boolean
  sources: ComparisonSource[]
}
```

**Emits:**
```typescript
interface Emits {
  (e: 'update:isOpen', value: boolean): void
  (e: 'removeSource', id: string): void
}
```

**Behavior:**
- `isOpen` true일 때 전체화면 모달 표시
- 닫기 버튼/뒤로가기로 닫기
- Footer에서 Chip 클릭 시 소스 제거

---

### 2-3. MultiChartGrid.vue

**Purpose:** 격자 레이아웃으로 여러 차트 표시

**Layout:**
```vue
<v-row dense>
  <v-col v-for="source in sources" :key="source.id" cols="12" sm="6">
    <v-card variant="flat" class="pa-2 mb-2">
      <v-card-title class="text-subtitle-2">{{ source.name }}</v-card-title>
      <PortfolioChart
        :data="getSourceData(source)"
        :projections="getSourceProjections(source)"
      />
    </v-card>
  </v-col>
</v-row>
```

**Props:**
```typescript
interface Props {
  sources: ComparisonSource[]
}
```

**Behavior:**
- Desktop: 2열 (sm="6")
- Mobile: 1열 (cols="12")
- 각 차트 독립적으로 데이터 로딩
- 로딩 중 Skeleton 표시

---

## 3. Data Management

### 3-1. API Integration

**Current API:** `GET /api/v1/history?year=2026`

**Response Structure:**
```typescript
{
  history: {
    records: Array<{date: string, amount: number}>,
    accounts: Array<{id: string, name: string}>,
    account_history: Array<{account_id: string, date: string, amount: number}>,
    projections: Array<{months: number, date: string, amount: number}>
  }
}
```

**No Additional Calls Needed:** 기존 API로 충분

---

### 3-2. Data Transformation

**Account-specific aggregation:**

```typescript
function accountAggregatedData(accountId: string): {date: string, value: number}[] {
  const accountHistory = historyStore.history?.account_history
  const records = accountHistory
    ?.filter(h => h.account_id === accountId)
    ?.map(h => ({ date: h.date, value: h.amount })) || []

  // Apply period-based aggregation
  if (timePeriod.value === 'weekly') return aggregateByWeek(records)
  if (timePeriod.value === 'monthly') return aggregateByMonth(records)
  return records
}

function getSourceProjections(source: ComparisonSource) {
  if (source.type === 'portfolio') {
    return historyStore.history?.projections || []
  }
  // Account-specific projections (if available)
  return []
}
```

---

## 4. UI/UX Design

### 4-1. Toss Style Application

**Colors:**
```css
--primary: #00BFFF;
--surface: #FAFAFA;
--border: rgba(0,0,0,0.04);
--text-primary: #1A1A1A;
--text-secondary: #8E8E93;
```

**Typography:**
```css
--font-heading: 18px Bold;
--font-body: 15px Medium;
--font-caption: 13px Medium;
```

**Spacing:**
- Card padding: 16px
- Grid gap: 8px
- Chip margin: 4px

---

### 4-2. Micro-interactions

**Add Source:**
- "+" 버튼 클릭 → Chip `scale(0)` → `scale(1)` (150ms)
- 진입 효과: `slide-x-reverse-transition`

**Open Comparison (FAB):**
- 하단 우측에 Floating Action Button
- `comparisonSources.length > 0`일 때 나타남
- 클릭 시 모달 `fade-transition`

**Chart Loading:**
- 각 차트에 개별 Skeleton
- 완료 시 `fade-in` (300ms)

---

### 4-3. Responsive Breakpoints

| Screen | Grid | Layout |
|--------|------|--------|
| Mobile (<600px) | 1열 | Stack vertical |
| Tablet (600-960px) | 2열 | 2xN grid |
| Desktop (>960px) | 2열 | 2xN grid |

---

## 5. Error Handling

### 5-1. Error Scenarios

| Scenario | Response |
|----------|----------|
| 데이터 로딩 실패 | 해당 차트 슬롯에 에러 메시지 + Retry 버튼 |
| 과도한 항목 추가 (8개+) | 토스트 "최대 8개까지 비교 가능" |
| 계좌 데이터 없음 | 드롭다운에서 비활성화 + 툴팁 "데이터 없음" |
| 네트워크 타임아웃 | Skeleton + 10초 후 Timeout 메시지 + 재시도 |

### 5-2. Edge Cases

| Case | Behavior |
|------|----------|
| 단일 항목만 선택 | 1열로 표시 + 메시지 "항목을 더 추가하여 비교하세요" |
| 기간에 데이터 부족 | 경고 "해당 기간의 데이터가 부족합니다" |
| 모바일에서 4개 이상 | 1열 스크롤 + 상단 Sticky 헤더 |
| 같은 소스 중복 | 토스트 "이미 추가된 항목입니다" |

### 5-3. User Feedback

**Loading:**
- 각 차트에 개별 Skeleton
- 전체 로딩 시 중앙 Spinner

**Success:**
- 항목 추가 시 토스트 "계좌A가 비교에 추가되었습니다" (2초)

**Error:**
- 친절한 언어: "데이터를 불러오지 못했어요. 다시 시도할까요?"
- 기술적 에러 숨김

---

## 6. Testing Strategy

### 6-1. Unit Tests (Vitest)

**Component Tests:**
```typescript
// TrendFilter.spec.ts
describe('TrendFilter', () => {
  it('adds source on button click', async () => {
    const wrapper = mount(TrendFilter)
    await wrapper.find('[data-test="add-btn"]').trigger('click')
    expect(wrapper.vm.comparisonSources.length).toBe(1)
  })

  it('disables add when no source selected', () => {
    const wrapper = mount(TrendFilter)
    expect(wrapper.find('[data-test="add-btn"]').attributes('disabled')).toBeDefined()
  })
})
```

**Store Tests:**
```typescript
// trend.spec.ts
describe('TrendStore', () => {
  it('removes source by id', () => {
    const store = useTrendStore()
    store.addComparisonSource({ id: 'test', name: 'Test', type: 'account' })
    store.removeComparisonSource('test')
    expect(store.comparisonSources.length).toBe(0)
  })

  it('limits to 8 sources', () => {
    const store = useTrendStore()
    for (let i = 0; i < 10; i++) {
      store.addComparisonSource({ id: `${i}`, name: `Test${i}`, type: 'account' })
    }
    expect(store.comparisonSources.length).toBe(8)
  })
})
```

---

### 6-2. Integration Tests (Playwright)

**User Flow:**
```typescript
test('add and compare accounts', async ({ page }) => {
  await page.goto('/')

  // Select source
  await page.selectOption('[data-test="source-select"]', 'account-a')
  await page.click('[data-test="add-btn"]')

  // Open comparison modal
  await page.click('[data-test="compare-fab"]')

  // Verify grid
  await expect(page.locator('.comparison-grid .chart-card')).toHaveCount(2)
})

test('remove source from comparison', async ({ page }) => {
  await page.goto('/')
  // ... add source, open modal

  await page.click('[data-test="chip-account-a"] .close-btn')
  await expect(page.locator('.comparison-grid .chart-card')).toHaveCount(1)
})
```

---

### 6-3. Visual Regression Tests

**Snapshots:**
- 비교 모달 격자 레이아웃
- 필터 컴포넌트 상태별 (0개, 1개, 2개 선택)
- 모바일/데스크톱 반응형

---

### 6-4. Performance Tests

**Metrics:**
- 8개 차트 동시 렌더링: < 1000ms
- 모달 열기: < 500ms
- 차트 전환: < 300ms
- Skeleton → 데이터 로딩: < 200ms

---

## 7. Implementation Priority

### Phase 1: Foundation (Priority 1)
1. `trend.ts` Pinia store 생성
2. `TrendFilter.vue` 기본 구조
3. 데이터 변환 함수 구현

### Phase 2: Modal & Grid (Priority 1)
1. `ComparisonModal.vue` 구조
2. `MultiChartGrid.vue` 레이아웃
3. PortfolioChart props 확장

### Phase 3: Integration (Priority 2)
1. Dashboard.vue 통합
2. FAB (Floating Action Button) 추가
3. 토스트 메시지 연동

### Phase 4: Polish (Priority 3)
1. 애니메이션 추가
2. 마이크로 인터랙션
3. 에러 핸들링
4. 테스트 작성

---

## 8. Technical Constraints

### 8-1. Framework & Library

- **Frontend:** Vue 3 + TypeScript
- **UI Library:** Vuetify 3
- **Charts:** ECharts 5
- **State:** Pinia
- **Testing:** Vitest + Playwright

### 8-2. Browser Support

- Chrome/Edge: Latest 2 versions
- Safari: Latest 2 versions
- Mobile: iOS Safari 14+, Chrome Mobile

### 8-3. Performance

- Initial load: < 3s
- Interaction response: < 100ms
- Chart rendering: < 500ms (per chart)

---

## 9. Success Criteria

### 9-1. Functional

✅ 사용자가 최대 8개 데이터 소스를 추가하여 비교할 수 있다
✅ 각 차트는 독립적으로 zoom/pan/인터랙션이 가능하다
✅ 모바일과 데스크톱에서 모두 원활하게 작동한다
✅ 에러 상황에서 친절한 피드백을 제공한다

### 9-2. Non-functional

✅ 페이지 로딩 속도가 3초 이내다
✅ 차트 전환 시 300ms 이내에 반응한다
✅ 모든 인터랙션에 시각적 피드백이 있다
✅ 토스 스타일 가이드를 준수한다

---

## 10. Open Questions

**None** - All requirements clarified during brainstorming.

---

## Appendix A: User Stories

### US1: Add Comparison Source
**As a** user
**I want to** add multiple accounts to comparison
**So that** I can see their trends side-by-side

**Acceptance Criteria:**
- 드롭다운에서 계좌 선택 가능
- "+" 버튼으로 추가
- 중복 추가 방지
- 최대 8개 제한

### US2: Compare in Modal
**As a** user
**I want to** open a modal to see all comparisons
**So that** I can focus on comparison without clutter

**Acceptance Criteria:**
- FAB 또는 버튼으로 모달 열기
- 2열 격자 레이아웃
- 각 차트에 제목 표시
- 모달에서 항목 제거

### US3: Filter by Period
**As a** user
**I want to** change time period (3M, 6M, 1Y, All)
**So that** I can see different time ranges

**Acceptance Criteria:**
- Segmented control로 선택
- 모든 차트에 동시 적용
- 선택 상태 시각적으로 명확

---

**Document End**
