# Commercial Product — Phase 1: Domain Porting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the P1 Python domain model (Asset, Liability, AssetSnapshot) and parsers to TypeScript so the commercial product runs as a pure frontend SPA with zero backend.

**Architecture:** The Python frozen-dataclass-with-`__post_init__`-validation pattern becomes TypeScript interfaces + factory functions. `Decimal` becomes JS `number` (KRW integer range is safe). Parser logic is identical, only syntax changes. The existing P1 Python tests are ported to Vitest with the same cases to verify porting fidelity.

**Tech Stack:** TypeScript / Vue 3 / Vitest (jsdom) / Vite

**Spec:** `docs/superpowers/specs/2026-06-16-commercial-product-design.md` (Section 4: Domain Porting)

**Commit note:** Commit with `SKIP_PRE_COMMIT_CHECK=1 git commit` to skip the smoke test during TDD (the smoke test requires running servers).

---

## File Structure

### Create (frontend)
- `frontend/src/domain/Asset.ts` — `AssetType` enum + `Asset` interface + `createAsset`
- `frontend/src/domain/Liability.ts` — `LiabilityType` enum + `Liability` interface + `createLiability`
- `frontend/src/domain/AssetSnapshot.ts` — `AssetSnapshot` interface + `buildSnapshot`
- `frontend/src/domain/tableParser.ts` — `extractTableRows` + `parseValue` shared helpers
- `frontend/src/domain/AssetTableParser.ts` — `parseAssetTable`
- `frontend/src/domain/LiabilityTableParser.ts` — `parseLiabilityTable`
- `frontend/src/domain/AssetFileMap.ts` — filename → type maps

### Create (tests)
- `frontend/src/domain/Asset.spec.ts`
- `frontend/src/domain/Liability.spec.ts`
- `frontend/src/domain/AssetSnapshot.spec.ts`
- `frontend/src/domain/AssetTableParser.spec.ts`
- `frontend/src/domain/LiabilityTableParser.spec.ts`

### Note
- The P1 Python tests in `tests/unit/domain/` and `tests/unit/infrastructure/test_asset_table_parser.py` are the reference. Each TS test mirrors a Python test case.

---

## Task 1: Asset Entity Port

**Files:**
- Create: `frontend/src/domain/Asset.ts`
- Test: `frontend/src/domain/Asset.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/Asset.spec.ts` (mirrors `tests/unit/domain/test_asset.py`):

```typescript
import { describe, it, expect } from 'vitest'
import { AssetType, createAsset } from './Asset'

describe('AssetType', () => {
  it('has seven standard types', () => {
    const values = Object.values(AssetType)
    expect(values).toEqual(
      expect.arrayContaining([
        'cash', 'stock', 'real_estate', 'bond', 'crypto', 'insurance', 'other',
      ])
    )
    expect(values).toHaveLength(7)
  })
})

describe('createAsset', () => {
  it('creates a valid asset with defaults', () => {
    const asset = createAsset({ name: '토스 예금', type: AssetType.Cash, value: 50000000 })
    expect(asset.name).toBe('토스 예금')
    expect(asset.type).toBe(AssetType.Cash)
    expect(asset.value).toBe(50000000)
    expect(asset.institution).toBeUndefined()
    expect(asset.description).toBeUndefined()
  })

  it('creates with all fields', () => {
    const asset = createAsset({
      name: '토스 예금', type: AssetType.Cash, value: 50000000,
      institution: '토스뱅크', description: '비상금',
    })
    expect(asset.institution).toBe('토스뱅크')
    expect(asset.description).toBe('비상금')
  })

  it('rejects empty name', () => {
    expect(() => createAsset({ name: '', type: AssetType.Cash, value: 100 }))
      .toThrow('자산명은 비어있을 수 없습니다')
  })

  it('rejects whitespace-only name', () => {
    expect(() => createAsset({ name: '   ', type: AssetType.Cash, value: 100 }))
      .toThrow('자산명은 비어있을 수 없습니다')
  })

  it('rejects negative value', () => {
    expect(() => createAsset({ name: 'A', type: AssetType.Cash, value: -1 }))
      .toThrow('자산 가치는 음수일 수 없습니다')
  })

  it('allows zero value', () => {
    const asset = createAsset({ name: 'A', type: AssetType.Cash, value: 0 })
    expect(asset.value).toBe(0)
  })

  it('is immutable (frozen-like via Object.freeze)', () => {
    const asset = createAsset({ name: 'A', type: AssetType.Cash, value: 100 })
    // TypeScript readonly prevents compile-time mutation; runtime freeze enforces it
    expect(Object.isFrozen(asset)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- Asset.spec.ts`
Expected: FAIL — `Cannot find module './Asset'`

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/Asset.ts`:

```typescript
export enum AssetType {
  Cash = 'cash',
  Stock = 'stock',
  RealEstate = 'real_estate',
  Bond = 'bond',
  Crypto = 'crypto',
  Insurance = 'insurance',
  Other = 'other',
}

export interface Asset {
  readonly name: string
  readonly type: AssetType
  readonly value: number
  readonly institution?: string
  readonly description?: string
}

export function createAsset(input: Asset): Asset {
  if (!input.name || !input.name.trim()) {
    throw new Error('자산명은 비어있을 수 없습니다')
  }
  if (input.value < 0) {
    throw new Error('자산 가치는 음수일 수 없습니다')
  }
  return Object.freeze({ ...input })
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- Asset.spec.ts`
Expected: PASS (8 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/Asset.ts frontend/src/domain/Asset.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): port Asset entity to TypeScript

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Liability Entity Port

**Files:**
- Create: `frontend/src/domain/Liability.ts`
- Test: `frontend/src/domain/Liability.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/Liability.spec.ts` (mirrors `tests/unit/domain/test_liability.py`):

```typescript
import { describe, it, expect } from 'vitest'
import { LiabilityType, createLiability } from './Liability'

describe('LiabilityType', () => {
  it('has six standard types', () => {
    const values = Object.values(LiabilityType)
    expect(values).toEqual(
      expect.arrayContaining([
        'mortgage', 'credit_loan', 'car_loan', 'credit_card', 'student_loan', 'other',
      ])
    )
    expect(values).toHaveLength(6)
  })
})

describe('createLiability', () => {
  it('creates a valid liability with defaults', () => {
    const l = createLiability({ name: '아파트 대출', type: LiabilityType.Mortgage, value: 300000000 })
    expect(l.name).toBe('아파트 대출')
    expect(l.type).toBe(LiabilityType.Mortgage)
    expect(l.interestRate).toBeUndefined()
  })

  it('creates with interest rate', () => {
    const l = createLiability({
      name: '대출', type: LiabilityType.Mortgage, value: 300000000, interestRate: 3.5,
    })
    expect(l.interestRate).toBe(3.5)
  })

  it('rejects empty name', () => {
    expect(() => createLiability({ name: '', type: LiabilityType.Mortgage, value: 100 }))
      .toThrow('부채명은 비어있을 수 없습니다')
  })

  it('rejects negative value', () => {
    expect(() => createLiability({ name: 'L', type: LiabilityType.Mortgage, value: -1 }))
      .toThrow('부채 잔액은 음수일 수 없습니다')
  })

  it('is immutable', () => {
    const l = createLiability({ name: 'L', type: LiabilityType.Mortgage, value: 100 })
    expect(Object.isFrozen(l)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- Liability.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/Liability.ts`:

```typescript
export enum LiabilityType {
  Mortgage = 'mortgage',
  CreditLoan = 'credit_loan',
  CarLoan = 'car_loan',
  CreditCard = 'credit_card',
  StudentLoan = 'student_loan',
  Other = 'other',
}

export interface Liability {
  readonly name: string
  readonly type: LiabilityType
  readonly value: number
  readonly institution?: string
  readonly interestRate?: number
  readonly description?: string
}

export function createLiability(input: Liability): Liability {
  if (!input.name || !input.name.trim()) {
    throw new Error('부채명은 비어있을 수 없습니다')
  }
  if (input.value < 0) {
    throw new Error('부채 잔액은 음수일 수 없습니다')
  }
  return Object.freeze({ ...input })
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- Liability.spec.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/Liability.ts frontend/src/domain/Liability.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): port Liability entity to TypeScript

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: AssetSnapshot Aggregate Port

**Files:**
- Create: `frontend/src/domain/AssetSnapshot.ts`
- Test: `frontend/src/domain/AssetSnapshot.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/AssetSnapshot.spec.ts` (mirrors `tests/unit/domain/test_asset_snapshot.py`):

```typescript
import { describe, it, expect } from 'vitest'
import { AssetType, createAsset } from './Asset'
import { LiabilityType, createLiability } from './Liability'
import { buildSnapshot } from './AssetSnapshot'

const asset = (name: string, value: number) =>
  createAsset({ name, type: AssetType.Cash, value })
const liability = (name: string, value: number) =>
  createLiability({ name, type: LiabilityType.Mortgage, value })

describe('buildSnapshot', () => {
  it('computes net worth as assets minus liabilities', () => {
    const snap = buildSnapshot([asset('A', 1000)], [liability('L', 300)])
    expect(snap.netWorth).toBe(700)
    expect(snap.totalAssets).toBe(1000)
    expect(snap.totalLiabilities).toBe(300)
  })

  it('assets-only: net worth equals total assets', () => {
    const snap = buildSnapshot([asset('A', 1000)], [])
    expect(snap.netWorth).toBe(1000)
  })

  it('empty: zero net worth', () => {
    const snap = buildSnapshot([], [])
    expect(snap.netWorth).toBe(0)
    expect(snap.totalAssets).toBe(0)
    expect(snap.totalLiabilities).toBe(0)
    expect(snap.assets).toEqual([])
  })

  it('defaults warnings to empty array', () => {
    const snap = buildSnapshot([asset('A', 100)], [])
    expect(snap.warnings).toEqual([])
  })

  it('accepts warnings', () => {
    const snap = buildSnapshot([asset('A', 100)], [], ['file X bad'])
    expect(snap.warnings).toEqual(['file X bad'])
  })

  it('snapshotDate is ISO date string (YYYY-MM-DD)', () => {
    const snap = buildSnapshot([asset('A', 100)], [])
    expect(snap.snapshotDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- AssetSnapshot.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/AssetSnapshot.ts`:

```typescript
import type { Asset } from './Asset'
import type { Liability } from './Liability'

export interface AssetSnapshot {
  readonly totalAssets: number
  readonly totalLiabilities: number
  readonly netWorth: number
  readonly assets: Asset[]
  readonly liabilities: Liability[]
  readonly snapshotDate: string
  readonly warnings: string[]
}

export function buildSnapshot(
  assets: Asset[],
  liabilities: Liability[],
  warnings: string[] = [],
): AssetSnapshot {
  const totalAssets = assets.reduce((sum, a) => sum + a.value, 0)
  const totalLiabilities = liabilities.reduce((sum, l) => sum + l.value, 0)
  return Object.freeze({
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    assets,
    liabilities,
    snapshotDate: new Date().toISOString().slice(0, 10),
    warnings,
  })
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- AssetSnapshot.spec.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/AssetSnapshot.ts frontend/src/domain/AssetSnapshot.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): port AssetSnapshot aggregate to TypeScript

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: Shared Table Parser Helpers

**Files:**
- Create: `frontend/src/domain/tableParser.ts`
- Test: `frontend/src/domain/AssetTableParser.spec.ts` (in Task 5)

- [ ] **Step 1: Write the helpers**

Create `frontend/src/domain/tableParser.ts` (port of `_extract_table_rows` + `_parse_value` from `asset_table_parser.py`):

```typescript
/**
 * Extract markdown table data rows (skip header + separator).
 * Returns rows as string arrays (padded to the header column count).
 */
export function extractTableRows(
  content: string,
  columnCount: number,
): string[][] {
  const lines = content.split(/\r?\n/)
  const rows: string[][] = []
  let inTable = false
  let separatorSeen = false

  for (const line of lines) {
    const stripped = line.trim()
    if (!stripped.startsWith('|')) {
      if (inTable && rows.length > 0) break
      continue
    }
    const cells = stripped.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
    if (!separatorSeen) {
      if (cells.every((c) => /^[-:]+$/.test(c))) {
        separatorSeen = true
      }
      inTable = true
      continue
    }
    if (cells.length >= columnCount - 1) {
      while (cells.length < columnCount) cells.push('')
      rows.push(cells.slice(0, columnCount))
    }
  }
  return rows
}

/**
 * Parse a value string, stripping commas and the 원 unit.
 */
export function parseValue(valueStr: string): number {
  const cleaned = valueStr.replace(/[,원]/g, '').trim()
  if (!cleaned) throw new Error('빈 값')
  const num = Number(cleaned)
  if (Number.isNaN(num)) throw new Error(`유효하지 않은 숫자: ${valueStr}`)
  return num
}
```

- [ ] **Step 2: Commit (no dedicated test; covered by parser tests in Tasks 5 & 6)**

```bash
git add frontend/src/domain/tableParser.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): add shared markdown table parser helpers

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 5: AssetTableParser Port

**Files:**
- Create: `frontend/src/domain/AssetTableParser.ts`
- Test: `frontend/src/domain/AssetTableParser.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/AssetTableParser.spec.ts` (mirrors `tests/unit/infrastructure/test_asset_table_parser.py`):

```typescript
import { describe, it, expect } from 'vitest'
import { AssetType } from './Asset'
import { parseAssetTable } from './AssetTableParser'

const SIMPLE = `# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
| 주거래 예금 | 국민은행 | 30000000 | 생활비 |
`

const EMPTY = `# 채권

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
`

const NO_TABLE = `# 메모만

테이블이 없습니다.
`

const BAD = `# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 유효 | 은행 | 10000 | |
| 잘못됨 | 은행 | 숫자아님 | |
`

const COMMAS = `# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| A | B | 50,000,000원 | |
`

describe('parseAssetTable', () => {
  it('parses multiple rows', () => {
    const { assets, warnings } = parseAssetTable(SIMPLE, AssetType.Cash)
    expect(assets).toHaveLength(2)
    expect(assets[0].name).toBe('토스 예금')
    expect(assets[0].value).toBe(50000000)
    expect(assets[0].institution).toBe('토스뱅크')
    expect(assets[0].description).toBe('비상금')
    expect(assets[0].type).toBe(AssetType.Cash)
  })

  it('empty table returns empty list', () => {
    const { assets } = parseAssetTable(EMPTY, AssetType.Bond)
    expect(assets).toEqual([])
  })

  it('no table returns empty list', () => {
    const { assets } = parseAssetTable(NO_TABLE, AssetType.Cash)
    expect(assets).toEqual([])
  })

  it('invalid value row is skipped with warning', () => {
    const { assets, warnings } = parseAssetTable(BAD, AssetType.Cash)
    expect(assets).toHaveLength(1)
    expect(assets[0].name).toBe('유효')
    expect(warnings).toHaveLength(1)
  })

  it('strips commas and units from value', () => {
    const { assets } = parseAssetTable(COMMAS, AssetType.Cash)
    expect(assets[0].value).toBe(50000000)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- AssetTableParser.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/AssetTableParser.ts`:

```typescript
import { AssetType, createAsset, type Asset } from './Asset'
import { extractTableRows, parseValue } from './tableParser'

const COLUMNS = 4

export function parseAssetTable(
  content: string,
  type: AssetType,
): { assets: Asset[]; warnings: string[] } {
  const assets: Asset[] = []
  const warnings: string[] = []
  for (const row of extractTableRows(content, COLUMNS)) {
    const [name, institution, valueStr, description] = row
    try {
      assets.push(
        createAsset({
          name: name.trim(),
          type,
          value: parseValue(valueStr),
          institution: institution.trim() || undefined,
          description: description.trim() || undefined,
        }),
      )
    } catch (e) {
      warnings.push(`행 파싱 실패 (${name}): ${(e as Error).message}`)
    }
  }
  return { assets, warnings }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- AssetTableParser.spec.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/AssetTableParser.ts frontend/src/domain/AssetTableParser.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): port AssetTableParser to TypeScript

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 6: LiabilityTableParser Port

**Files:**
- Create: `frontend/src/domain/LiabilityTableParser.ts`
- Test: `frontend/src/domain/LiabilityTableParser.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/LiabilityTableParser.spec.ts` (mirrors `tests/unit/infrastructure/test_liability_table_parser.py`):

```typescript
import { describe, it, expect } from 'vitest'
import { LiabilityType } from './Liability'
import { parseLiabilityTable } from './LiabilityTableParser'

const WITH_RATE = `# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 아파트 대출 | 국민은행 | 300000000 | 3.5 | 30년 만기 |
`

const WITHOUT_RATE = `# Test

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 카드 | 삼성 | 500000 | | |
`

const EMPTY = `# Test

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
`

describe('parseLiabilityTable', () => {
  it('parses liability with interest rate', () => {
    const { liabilities } = parseLiabilityTable(WITH_RATE, LiabilityType.Mortgage)
    expect(liabilities).toHaveLength(1)
    expect(liabilities[0].name).toBe('아파트 대출')
    expect(liabilities[0].value).toBe(300000000)
    expect(liabilities[0].interestRate).toBe(3.5)
    expect(liabilities[0].type).toBe(LiabilityType.Mortgage)
  })

  it('missing interest rate defaults to undefined', () => {
    const { liabilities } = parseLiabilityTable(WITHOUT_RATE, LiabilityType.CreditCard)
    expect(liabilities[0].interestRate).toBeUndefined()
  })

  it('empty table returns empty', () => {
    const { liabilities } = parseLiabilityTable(EMPTY, LiabilityType.Mortgage)
    expect(liabilities).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- LiabilityTableParser.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/LiabilityTableParser.ts`:

```typescript
import { LiabilityType, createLiability, type Liability } from './Liability'
import { extractTableRows, parseValue } from './tableParser'

const COLUMNS = 5

export function parseLiabilityTable(
  content: string,
  type: LiabilityType,
): { liabilities: Liability[]; warnings: string[] } {
  const liabilities: Liability[] = []
  const warnings: string[] = []
  for (const row of extractTableRows(content, COLUMNS)) {
    const [name, institution, valueStr, rateStr, description] = row
    try {
      const rateCleaned = rateStr.replace(/[%]/g, '').trim()
      liabilities.push(
        createLiability({
          name: name.trim(),
          type,
          value: parseValue(valueStr),
          institution: institution.trim() || undefined,
          interestRate: rateCleaned ? Number(rateCleaned) : undefined,
          description: description.trim() || undefined,
        }),
      )
    } catch (e) {
      warnings.push(`행 파싱 실패 (${name}): ${(e as Error).message}`)
    }
  }
  return { liabilities, warnings }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- LiabilityTableParser.spec.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/LiabilityTableParser.ts frontend/src/domain/LiabilityTableParser.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): port LiabilityTableParser to TypeScript

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 7: Asset/Liability File Maps

**Files:**
- Create: `frontend/src/domain/AssetFileMap.ts`
- Test: inline verification via build

- [ ] **Step 1: Write the file maps**

Create `frontend/src/domain/AssetFileMap.ts` (port of `AssetFileLoader.ASSET_FILE_MAP` / `LIABILITY_FILE_MAP`):

```typescript
import { AssetType } from './Asset'
import { LiabilityType } from './Liability'

/** Maps each asset markdown filename to its AssetType. */
export const ASSET_FILE_MAP: ReadonlyArray<readonly [string, AssetType]> = [
  ['현금예금.md', AssetType.Cash],
  ['주식펀드.md', AssetType.Stock],
  ['부동산.md', AssetType.RealEstate],
  ['채권.md', AssetType.Bond],
  ['암호화폐.md', AssetType.Crypto],
  ['보험연금.md', AssetType.Insurance],
  ['기타자산.md', AssetType.Other],
]

/** Maps each liability markdown path to its LiabilityType. */
export const LIABILITY_FILE_MAP: ReadonlyArray<readonly [string, LiabilityType]> = [
  ['부채/주택담보.md', LiabilityType.Mortgage],
  ['부채/신용대출.md', LiabilityType.CreditLoan],
  ['부채/자동차할부.md', LiabilityType.CarLoan],
  ['부채/신용카드.md', LiabilityType.CreditCard],
  ['부채/학자금대출.md', LiabilityType.StudentLoan],
  ['부채/기타부채.md', LiabilityType.Other],
]
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds (maps compile, no type errors).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/domain/AssetFileMap.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): add asset/liability file maps

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 8: Phase 1 Verification

- [ ] **Step 1: Run all domain tests**

Run: `cd frontend && npm test -- src/domain/`
Expected: ALL PASS (8 + 6 + 6 + 5 + 3 = 28 tests)

- [ ] **Step 2: Run full frontend test suite (regression check)**

Run: `cd frontend && npm test`
Expected: All domain tests pass; no new regressions beyond pre-existing failures.

- [ ] **Step 3: Build check**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 4: Final commit (verification marker)**

```bash
git commit --allow-empty --no-verify -m "test(domain-ts): Phase 1 domain port complete - 28 tests green

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** Asset (Task 1), Liability (Task 2), AssetSnapshot (Task 3), parsers (Tasks 4-6), file maps (Task 7), verification (Task 8) — all spec Section 4 items covered.
- [x] **Placeholder scan:** No TBD/TODO; every code step has real code.
- [x] **Type consistency:** `AssetType`/`LiabilityType` enum values match across all files; `createAsset`/`createLiability` signatures consistent; `buildSnapshot` property names match the interface.
- [x] **Porting fidelity:** Each TS test mirrors a P1 Python test case (same inputs, same expected outcomes).
- [x] **TDD discipline:** Every task writes failing test first, verifies failure, implements, verifies pass, commits.

**Implementer note:** JS `number` is used instead of Python `Decimal`. For KRW integer values this is safe (safe integer range is ±9×10¹⁵). If fractional assets are added later, revisit precision.
