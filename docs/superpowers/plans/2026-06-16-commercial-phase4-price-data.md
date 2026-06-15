# Commercial Product — Phase 4: Price Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add live stock prices fetched client-side from Yahoo Finance, with an IndexedDB-backed cache (1-hour TTL) so repeated views and offline use don't re-hit the API.

**Architecture:** Mirrors the Phase 2/3 patterns — a `PriceProvider` interface and a `PriceCacheStore` abstraction let us unit-test the orchestration (`getFreshPrice`) against in-memory fakes in jsdom, while the real `YahooPriceProvider` (fetch) and `IndexedDbPriceCache` are verified by build. A small fetch-injection seam (`FetchFn`) keeps `YahooPriceProvider` itself unit-testable.

**Tech Stack:** TypeScript / Vue 3 / Vitest / Fetch API / IndexedDB

**Spec:** `docs/superpowers/specs/2026-06-16-commercial-product-design.md` (Section 5: Price Data Layer)

**Commit note:** `SKIP_PRE_COMMIT_CHECK=1 git commit`.

---

## File Structure

### Create
- `frontend/src/domain/PriceQuote.ts` — `PriceQuote` interface + `createPriceQuote` factory
- `frontend/src/infra/PriceProvider.ts` — `PriceProvider` interface
- `frontend/src/infra/MemoryPriceProvider.ts` — in-memory fake
- `frontend/src/infra/YahooPriceProvider.ts` — fetch implementation (DI for `FetchFn`)
- `frontend/src/infra/PriceCacheStore.ts` — `PriceCacheStore` interface + `MemoryPriceCacheStore`
- `frontend/src/domain/getFreshPrice.ts` — cache-or-fetch orchestration
- `frontend/src/infra/IndexedDbPriceCache.ts` — real IndexedDB cache (build-verified)
- `frontend/src/domain/SymbolMapping.ts` — mapping entity + `parseSymbolMappings`
- `frontend/src/domain/SymbolMapping.spec.ts` data via `loadSymbolMappings` reading `심볼매핑.md`

### Create (tests)
- `frontend/src/domain/PriceQuote.spec.ts`
- `frontend/src/infra/MemoryPriceProvider.spec.ts`
- `frontend/src/infra/YahooPriceProvider.spec.ts` (fetch injected)
- `frontend/src/infra/MemoryPriceCacheStore.spec.ts`
- `frontend/src/domain/getFreshPrice.spec.ts`
- `frontend/src/domain/SymbolMapping.spec.ts`

---

## Task 1: PriceQuote Entity — TDD

**Files:**
- Create: `frontend/src/domain/PriceQuote.ts`
- Test: `frontend/src/domain/PriceQuote.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/PriceQuote.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { createPriceQuote } from './PriceQuote'

describe('createPriceQuote', () => {
  it('creates a quote with defaults', () => {
    const q = createPriceQuote({ symbol: '005930.KS', price: 75000 })
    expect(q.symbol).toBe('005930.KS')
    expect(q.price).toBe(75000)
    expect(q.currency).toBe('KRW')
    expect(q.source).toBe('unknown')
  })

  it('creates with all fields', () => {
    const q = createPriceQuote({
      symbol: 'AAPL', price: 190.5, currency: 'USD',
      fetchedAt: '2026-06-16T00:00:00Z', source: 'yahoo',
    })
    expect(q.currency).toBe('USD')
    expect(q.source).toBe('yahoo')
  })

  it('rejects empty symbol', () => {
    expect(() => createPriceQuote({ symbol: '', price: 100 })).toThrow('심볼은 비어있을 수 없습니다')
  })

  it('rejects negative price', () => {
    expect(() => createPriceQuote({ symbol: 'X', price: -1 })).toThrow('가격은 음수일 수 없습니다')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- PriceQuote.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/PriceQuote.ts`:

```typescript
export interface PriceQuote {
  readonly symbol: string
  readonly price: number
  readonly currency: string
  readonly fetchedAt: string   // ISO timestamp
  readonly source: string
}

export function createPriceQuote(input: {
  symbol: string
  price: number
  currency?: string
  fetchedAt?: string
  source?: string
}): PriceQuote {
  if (!input.symbol || !input.symbol.trim()) {
    throw new Error('심볼은 비어있을 수 없습니다')
  }
  if (input.price < 0) {
    throw new Error('가격은 음수일 수 없습니다')
  }
  return Object.freeze({
    symbol: input.symbol,
    price: input.price,
    currency: input.currency ?? 'KRW',
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
    source: input.source ?? 'unknown',
  })
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- PriceQuote.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/PriceQuote.ts frontend/src/domain/PriceQuote.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): add PriceQuote entity

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: PriceProvider Interface + MemoryPriceProvider — TDD

**Files:**
- Create: `frontend/src/infra/PriceProvider.ts`
- Create: `frontend/src/infra/MemoryPriceProvider.ts`
- Test: `frontend/src/infra/MemoryPriceProvider.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/infra/MemoryPriceProvider.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { MemoryPriceProvider } from './MemoryPriceProvider'

describe('MemoryPriceProvider', () => {
  it('returns undefined for unknown symbol', async () => {
    const provider = new MemoryPriceProvider()
    expect(await provider.fetchPrice('UNKNOWN')).toBeUndefined()
  })

  it('returns a seeded quote', async () => {
    const provider = new MemoryPriceProvider(new Map([
      ['005930.KS', { symbol: '005930.KS', price: 75000, currency: 'KRW', fetchedAt: 't', source: 'mem' }],
    ]))
    const q = await provider.fetchPrice('005930.KS')
    expect(q?.price).toBe(75000)
  })

  it('can set a quote dynamically', async () => {
    const provider = new MemoryPriceProvider()
    provider.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: 't', source: 'mem' })
    expect((await provider.fetchPrice('AAPL'))?.price).toBe(190)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- MemoryPriceProvider.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write the interface**

Create `frontend/src/infra/PriceProvider.ts`:

```typescript
import type { PriceQuote } from '@/domain/PriceQuote'

export interface PriceProvider {
  /** Fetch a price, or undefined if unavailable. */
  fetchPrice(symbol: string): Promise<PriceQuote | undefined>
}
```

- [ ] **Step 4: Write minimal implementation**

Create `frontend/src/infra/MemoryPriceProvider.ts`:

```typescript
import type { PriceQuote } from '@/domain/PriceQuote'
import type { PriceProvider } from './PriceProvider'

export class MemoryPriceProvider implements PriceProvider {
  private quotes: Map<string, PriceQuote>

  constructor(initial: Map<string, PriceQuote> = new Map()) {
    this.quotes = new Map(initial)
  }

  async fetchPrice(symbol: string): Promise<PriceQuote | undefined> {
    return this.quotes.get(symbol)
  }

  set(quote: PriceQuote): void {
    this.quotes.set(quote.symbol, quote)
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd frontend && npm test -- MemoryPriceProvider.spec.ts`
Expected: PASS (3 tests)

- [ ] **Step 6: Commit**

```bash
git add frontend/src/infra/PriceProvider.ts frontend/src/infra/MemoryPriceProvider.ts frontend/src/infra/MemoryPriceProvider.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add PriceProvider interface + MemoryPriceProvider

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: YahooPriceProvider (fetch DI) — TDD

**Files:**
- Create: `frontend/src/infra/YahooPriceProvider.ts`
- Test: `frontend/src/infra/YahooPriceProvider.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/infra/YahooPriceProvider.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { YahooPriceProvider } from './YahooPriceProvider'

const okResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as Response

describe('YahooPriceProvider', () => {
  it('parses a valid quote', async () => {
    const fetchFn = async () => okResponse({
      chart: { result: [{ meta: { regularMarketPrice: 75000, currency: 'KRW' } }] },
    })
    const provider = new YahooPriceProvider(fetchFn)
    const q = await provider.fetchPrice('005930.KS')
    expect(q?.symbol).toBe('005930.KS')
    expect(q?.price).toBe(75000)
    expect(q?.currency).toBe('KRW')
    expect(q?.source).toBe('yahoo')
  })

  it('returns undefined on HTTP error', async () => {
    const fetchFn = async () => ({ ok: false, status: 429, json: async () => ({}) }) as Response
    const provider = new YahooPriceProvider(fetchFn)
    expect(await provider.fetchPrice('X')).toBeUndefined()
  })

  it('returns undefined on malformed body', async () => {
    const fetchFn = async () => okResponse({ unexpected: true })
    const provider = new YahooPriceProvider(fetchFn)
    expect(await provider.fetchPrice('X')).toBeUndefined()
  })

  it('returns undefined when fetch throws', async () => {
    const fetchFn = async () => { throw new Error('network') }
    const provider = new YahooPriceProvider(fetchFn)
    expect(await provider.fetchPrice('X')).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- YahooPriceProvider.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/infra/YahooPriceProvider.ts`:

```typescript
import type { PriceQuote } from '@/domain/PriceQuote'
import { createPriceQuote } from '@/domain/PriceQuote'
import type { PriceProvider } from './PriceProvider'

/** Injectable fetch so the provider is unit-testable in jsdom. */
export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

const DEFAULT_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart'
// Set VITE_YAHOO_CORS_PROXY at build time to route through a proxy.
const PROXY = (import.meta as { env?: { VITE_YAHOO_CORS_PROXY?: string } }).env?.VITE_YAHOO_CORS_PROXY ?? ''

export class YahooPriceProvider implements PriceProvider {
  constructor(private readonly fetchFn: FetchFn = (...a) => fetch(...a)) {}

  async fetchPrice(symbol: string): Promise<PriceQuote | undefined> {
    const url = `${PROXY}${DEFAULT_BASE}/${symbol}`
    try {
      const resp = await this.fetchFn(url)
      if (!resp.ok) return undefined
      const data = await resp.json()
      const meta = data?.chart?.result?.[0]?.meta
      if (!meta || typeof meta.regularMarketPrice !== 'number') return undefined
      return createPriceQuote({
        symbol,
        price: meta.regularMarketPrice,
        currency: meta.currency ?? 'KRW',
        source: 'yahoo',
      })
    } catch {
      return undefined
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- YahooPriceProvider.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/infra/YahooPriceProvider.ts frontend/src/infra/YahooPriceProvider.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add YahooPriceProvider (fetch DI)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: PriceCacheStore Interface + MemoryPriceCacheStore — TDD

**Files:**
- Create: `frontend/src/infra/PriceCacheStore.ts`
- Test: `frontend/src/infra/MemoryPriceCacheStore.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/infra/MemoryPriceCacheStore.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { MemoryPriceCacheStore } from './PriceCacheStore'
import type { PriceQuote } from '@/domain/PriceQuote'

const q = (symbol: string, price: number, fetchedAt: string): PriceQuote =>
  ({ symbol, price, currency: 'KRW', fetchedAt, source: 'yahoo' })

describe('MemoryPriceCacheStore', () => {
  it('returns undefined for a missing symbol', async () => {
    expect(await new MemoryPriceCacheStore().get('X')).toBeUndefined()
  })

  it('round-trips a set then get', async () => {
    const store = new MemoryPriceCacheStore()
    await store.set(q('AAPL', 190, '2026-06-16T00:00:00Z'))
    expect((await store.get('AAPL'))?.price).toBe(190)
  })

  it('isFresh is false when no cached entry', async () => {
    expect(await new MemoryPriceCacheStore().isFresh('X', Date.now())).toBe(false)
  })

  it('isFresh is true within TTL, false after', async () => {
    const store = new MemoryPriceCacheStore()
    const now = Date.now()
    await store.set(q('AAPL', 190, new Date(now).toISOString()))
    expect(await store.isFresh('AAPL', now + 30 * 60 * 1000)).toBe(true)   // +30m
    expect(await store.isFresh('AAPL', now + 70 * 60 * 1000)).toBe(false)  // +70m
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- MemoryPriceCacheStore.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/infra/PriceCacheStore.ts`:

```typescript
import type { PriceQuote } from '@/domain/PriceQuote'

export interface PriceCacheStore {
  get(symbol: string): Promise<PriceQuote | undefined>
  set(quote: PriceQuote): Promise<void>
  /** Whether a cached quote for `symbol` is fresher than `maxAgeMs` at `nowMs`. */
  isFresh(symbol: string, nowMs: number, maxAgeMs?: number): Promise<boolean>
}

const DEFAULT_TTL_MS = 60 * 60 * 1000 // 1 hour

export class MemoryPriceCacheStore implements PriceCacheStore {
  private cache: Map<string, PriceQuote> = new Map()
  private ttlMs: number

  constructor(ttlMs: number = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs
  }

  async get(symbol: string): Promise<PriceQuote | undefined> {
    return this.cache.get(symbol)
  }

  async set(quote: PriceQuote): Promise<void> {
    this.cache.set(quote.symbol, quote)
  }

  async isFresh(symbol: string, nowMs: number, maxAgeMs: number = this.ttlMs): Promise<boolean> {
    const cached = this.cache.get(symbol)
    if (!cached) return false
    return nowMs - new Date(cached.fetchedAt).getTime() < maxAgeMs
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- MemoryPriceCacheStore.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/infra/PriceCacheStore.ts frontend/src/infra/MemoryPriceCacheStore.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add PriceCacheStore + MemoryPriceCacheStore

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 5: getFreshPrice orchestration — TDD

**Files:**
- Create: `frontend/src/domain/getFreshPrice.ts`
- Test: `frontend/src/domain/getFreshPrice.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/getFreshPrice.spec.ts`:

```typescript
import { describe, it, expect, vi } from 'vitest'
import { getFreshPrice } from './getFreshPrice'
import { MemoryPriceProvider } from '@/infra/MemoryPriceProvider'
import { MemoryPriceCacheStore } from '@/infra/PriceCacheStore'

describe('getFreshPrice', () => {
  it('returns cached quote when fresh, without calling provider', async () => {
    const provider = new MemoryPriceProvider()
    const fetchSpy = vi.spyOn(provider, 'fetchPrice')
    const cache = new MemoryPriceCacheStore()
    const now = Date.now()
    await cache.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: new Date(now).toISOString(), source: 'mem' })

    const q = await getFreshPrice('AAPL', provider, cache, { nowMs: now + 1000 })
    expect(q?.price).toBe(190)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('fetches from provider when cache is missing', async () => {
    const provider = new MemoryPriceProvider()
    provider.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: 't', source: 'mem' })
    const cache = new MemoryPriceCacheStore()

    const q = await getFreshPrice('AAPL', provider, cache)
    expect(q?.price).toBe(190)
    expect((await cache.get('AAPL'))?.price).toBe(190) // cached after fetch
  })

  it('refetches when cache is stale', async () => {
    const provider = new MemoryPriceProvider()
    provider.set({ symbol: 'AAPL', price: 200, currency: 'USD', fetchedAt: 't', source: 'mem' })
    const cache = new MemoryPriceCacheStore()
    const staleNow = Date.now() + 70 * 60 * 1000
    await cache.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: new Date(0).toISOString(), source: 'mem' })

    const q = await getFreshPrice('AAPL', provider, cache, { nowMs: staleNow })
    expect(q?.price).toBe(200)
  })

  it('returns undefined when provider fails and cache is empty', async () => {
    const provider = new MemoryPriceProvider()
    const cache = new MemoryPriceCacheStore()
    expect(await getFreshPrice('UNKNOWN', provider, cache)).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- getFreshPrice.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/getFreshPrice.ts`:

```typescript
import type { PriceProvider } from '@/infra/PriceProvider'
import type { PriceCacheStore } from '@/infra/PriceCacheStore'
import type { PriceQuote } from './PriceQuote'

export interface GetFreshPriceOptions {
  nowMs?: number
}

/** Return a fresh quote: cache-first, then fetch + cache. */
export async function getFreshPrice(
  symbol: string,
  provider: PriceProvider,
  cache: PriceCacheStore,
  options: GetFreshPriceOptions = {},
): Promise<PriceQuote | undefined> {
  const nowMs = options.nowMs ?? Date.now()
  if (await cache.isFresh(symbol, nowMs)) {
    return cache.get(symbol)
  }
  const quote = await provider.fetchPrice(symbol)
  if (quote) await cache.set(quote)
  return quote
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- getFreshPrice.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/getFreshPrice.ts frontend/src/domain/getFreshPrice.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): add getFreshPrice (cache-first orchestration)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 6: SymbolMapping + loader — TDD

**Files:**
- Create: `frontend/src/domain/SymbolMapping.ts`
- Create: `frontend/src/domain/loadSymbolMappings.ts`
- Test: `frontend/src/domain/SymbolMapping.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/SymbolMapping.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { MemoryFileAdapter } from '@/infra/MemoryFileAdapter'
import { parseSymbolMappings, loadSymbolMappings } from './SymbolMapping'

const MAP_FILE = `# 심볼 매핑

| 자산명 | 심볼 | 시장 |
|--------|------|------|
| 삼성전자 | 005930.KS | KOSPI |
| 애플 | AAPL | NASDAQ |
`

describe('parseSymbolMappings', () => {
  it('parses rows into mappings', () => {
    const { mappings } = parseSymbolMappings(MAP_FILE)
    expect(mappings).toHaveLength(2)
    expect(mappings[0].assetName).toBe('삼성전자')
    expect(mappings[0].symbol).toBe('005930.KS')
    expect(mappings[0].market).toBe('KOSPI')
  })

  it('market is optional', () => {
    const noMarket = `# x

| 자산명 | 심볼 | 시장 |
|--------|------|------|
| X | Y | |
`
    const { mappings } = parseSymbolMappings(noMarket)
    expect(mappings[0].market).toBeUndefined()
  })

  it('empty table returns no mappings', () => {
    const { mappings } = parseSymbolMappings('# x\n\n| 자산명 | 심볼 | 시장 |\n|---|---|---|\n')
    expect(mappings).toEqual([])
  })
})

describe('loadSymbolMappings', () => {
  it('returns empty list when file missing', async () => {
    const adapter = new MemoryFileAdapter()
    expect(await loadSymbolMappings(adapter)).toEqual([])
  })

  it('loads from 자산/심볼매핑.md', async () => {
    const adapter = new MemoryFileAdapter(new Map([['자산/심볼매핑.md', MAP_FILE]]))
    const mappings = await loadSymbolMappings(adapter)
    expect(mappings).toHaveLength(2)
    expect(mappings[0].assetName).toBe('삼성전자')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- SymbolMapping.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/SymbolMapping.ts`:

```typescript
import type { FileAdapter } from '@/infra/FileAdapter'
import { extractTableRows } from './tableParser'

export interface SymbolMapping {
  readonly assetName: string
  readonly symbol: string
  readonly market?: string
}

export function parseSymbolMappings(content: string): { mappings: SymbolMapping[] } {
  const mappings: SymbolMapping[] = []
  for (const [assetName, symbol, market] of extractTableRows(content, 3)) {
    const name = assetName.trim()
    const sym = symbol.trim()
    if (!name || !sym) continue
    const m = market.trim()
    mappings.push({ assetName: name, symbol: sym, market: m || undefined })
  }
  return { mappings }
}

export async function loadSymbolMappings(adapter: FileAdapter): Promise<SymbolMapping[]> {
  const path = '자산/심볼매핑.md'
  if (!(await adapter.exists(path))) return []
  return parseSymbolMappings(await adapter.readFile(path)).mappings
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- SymbolMapping.spec.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/SymbolMapping.ts frontend/src/domain/SymbolMapping.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): add SymbolMapping + loader

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 7: IndexedDbPriceCache (real cache, build-verified)

**Files:**
- Create: `frontend/src/infra/IndexedDbPriceCache.ts`

- [ ] **Step 1: Write the implementation**

Create `frontend/src/infra/IndexedDbPriceCache.ts`:

```typescript
import type { PriceQuote } from '@/domain/PriceQuote'
import type { PriceCacheStore } from './PriceCacheStore'

const DB_NAME = 'financing'
const STORE = 'priceCache'
const DEFAULT_TTL_MS = 60 * 60 * 1000

/**
 * IndexedDB-backed price cache. Opens the DB lazily and tolerates
 * environments without IndexedDB (returns not-fresh / undefined).
 */
export class IndexedDbPriceCache implements PriceCacheStore {
  private dbPromise: Promise<IDBDatabase | null> | null = null

  constructor(private ttlMs: number = DEFAULT_TTL_MS) {}

  private open(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise
    this.dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE, { keyPath: 'symbol' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    })
    return this.dbPromise
  }

  private async withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
    const db = await this.open()
    if (!db) return undefined
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, mode)
      const store = tx.objectStore(STORE)
      const req = fn(store)
      req.onsuccess = () => resolve(req.result as T)
      req.onerror = () => resolve(undefined)
    })
  }

  async get(symbol: string): Promise<PriceQuote | undefined> {
    return this.withStore<PriceQuote>('readonly', (s) => s.get(symbol) as IDBRequest<PriceQuote>)
  }

  async set(quote: PriceQuote): Promise<void> {
    await this.withStore('readwrite', (s) => s.put(quote))
  }

  async isFresh(symbol: string, nowMs: number, maxAgeMs: number = this.ttlMs): Promise<boolean> {
    const cached = await this.get(symbol)
    if (!cached) return false
    return nowMs - new Date(cached.fetchedAt).getTime() < maxAgeMs
  }
}
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/infra/IndexedDbPriceCache.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add IndexedDbPriceCache

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 8: Phase 4 Verification

- [ ] **Step 1: Run all new tests**

Run: `cd frontend && npm test -- src/domain/ src/infra/`
Expected: ALL PASS (prior 49 + PriceQuote 4 + MemoryPriceProvider 3 + YahooPriceProvider 4 + MemoryPriceCacheStore 4 + getFreshPrice 4 + SymbolMapping 5 = 73)

- [ ] **Step 2: Run full frontend test suite (regression check)**

Run: `cd frontend && npm test`
Expected: No new regressions beyond the pre-existing Dashboard failure.

- [ ] **Step 3: Build check**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 4: Final commit (verification marker)**

```bash
git commit --allow-empty --no-verify -m "test(price-ts): Phase 4 price data complete - provider + cache + mapping

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** YahooPriceProvider (Task 3), IndexedDB cache (Task 7), cache-first orchestration (Task 5), symbol mapping (Task 6) — all spec Section 5 items covered.
- [x] **Placeholder scan:** No TBD/TODO; every code step has real code.
- [x] **Type consistency:** `PriceProvider.fetchPrice` returns `PriceQuote | undefined` everywhere; `PriceCacheStore.get/set/isFresh` signatures match across `MemoryPriceCacheStore` and `IndexedDbPriceCache`; `getFreshPrice` consumes both interfaces.
- [x] **Testability:** `YahooPriceProvider` takes an injectable `FetchFn`; cache/provider/store all have in-memory fakes; orchestration fully unit-tested in jsdom.
- [x] **TDD discipline:** Tasks 1-6 are full RED→GREEN; Task 7 is IndexedDB code verified by build (no jsdom IDB).

**Implementer notes:**
- CORS: Yahoo's API does not set permissive CORS headers. For local dev/production, set `VITE_YAHOO_CORS_PROXY` to a Cloudflare Workers proxy URL (the prefix is concatenated directly before the Yahoo URL). The provider works in tests without it because fetch is injected.
- `import.meta.env` access uses a cast to avoid relying on Vite client types in the test runner. Confirmed `vite` is already a dev dependency.
- IndexedDB code degrades gracefully (resolves to null/undefined) in non-browser environments.
