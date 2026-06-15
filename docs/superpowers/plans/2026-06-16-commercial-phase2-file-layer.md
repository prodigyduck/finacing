# Commercial Product — Phase 2: File Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the local file layer — a `FileAdapter` abstraction over the File System Access API, plus an `AssetFileLoader` that reads the asset folder and produces assets/liabilities via the ported domain parsers.

**Architecture:** The File System Access API is a browser global (`window.showDirectoryPicker`) that jsdom can't provide. So we define a minimal `FileAdapter` interface and test the loader against an in-memory fake. The real browser adapter (`LocalFileAdapter`) is a thin wrapper that's verified by build + integration, not unit test. This separation keeps the domain logic testable without browser dependencies — the same pattern the Python `AssetFileLoader` used (it took a `base_path`; here we take a `FileAdapter`).

**Tech Stack:** TypeScript / Vue 3 / Vitest (jsdom) / File System Access API

**Spec:** `docs/superpowers/specs/2026-06-16-commercial-product-design.md` (Sections 2 & 3)

**Commit note:** `SKIP_PRE_COMMIT_CHECK=1 git commit` to skip the smoke test.

---

## File Structure

### Create
- `frontend/src/infra/FileAdapter.ts` — `FileAdapter` interface (abstraction over filesystem)
- `frontend/src/infra/LocalFileAdapter.ts` — browser File System Access API implementation
- `frontend/src/infra/MemoryFileAdapter.ts` — in-memory fake for tests
- `frontend/src/domain/loadAssets.ts` — `loadAssets` function (uses FileAdapter + parsers)

### Create (tests)
- `frontend/src/domain/loadAssets.spec.ts` — loader tests against `MemoryFileAdapter`
- `frontend/src/infra/MemoryFileAdapter.spec.ts` — fake adapter tests

### Note
- `LocalFileAdapter` (browser API) has no jsdom unit test; verified by build + type-check.

---

## Task 1: FileAdapter Interface

**Files:**
- Create: `frontend/src/infra/FileAdapter.ts`

- [ ] **Step 1: Write the interface**

Create `frontend/src/infra/FileAdapter.ts`:

```typescript
/**
 * Abstraction over a readable/writable asset folder.
 *
 * LocalFileAdapter implements this against the File System Access API.
 * MemoryFileAdapter implements this for tests.
 */
export interface FileAdapter {
  /** Read a file's text content. Throws if the file does not exist. */
  readFile(relativePath: string): Promise<string>

  /** Write text content to a file (creating it if needed). */
  writeFile(relativePath: string, content: string): Promise<void>

  /** Whether a file exists at the path. */
  exists(relativePath: string): Promise<boolean>
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/infra/FileAdapter.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add FileAdapter interface

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: MemoryFileAdapter (test fake)

**Files:**
- Create: `frontend/src/infra/MemoryFileAdapter.ts`
- Test: `frontend/src/infra/MemoryFileAdapter.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/infra/MemoryFileAdapter.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { MemoryFileAdapter } from './MemoryFileAdapter'

describe('MemoryFileAdapter', () => {
  it('reads a written file', async () => {
    const adapter = new MemoryFileAdapter()
    await adapter.writeFile('자산/현금예금.md', '# hello')
    expect(await adapter.readFile('자산/현금예금.md')).toBe('# hello')
  })

  it('reports existence', async () => {
    const adapter = new MemoryFileAdapter()
    expect(await adapter.exists('x.md')).toBe(false)
    await adapter.writeFile('x.md', 'data')
    expect(await adapter.exists('x.md')).toBe(true)
  })

  it('throws on missing file read', async () => {
    const adapter = new MemoryFileAdapter()
    await expect(adapter.readFile('missing.md')).rejects.toThrow()
  })

  it('can be seeded from initial files', async () => {
    const adapter = new MemoryFileAdapter(new Map([['seed.md', 'seeded']]))
    expect(await adapter.readFile('seed.md')).toBe('seeded')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- MemoryFileAdapter.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/infra/MemoryFileAdapter.ts`:

```typescript
import type { FileAdapter } from './FileAdapter'

export class MemoryFileAdapter implements FileAdapter {
  private files: Map<string, string>

  constructor(initial: Map<string, string> = new Map()) {
    this.files = new Map(initial)
  }

  async readFile(relativePath: string): Promise<string> {
    const content = this.files.get(relativePath)
    if (content === undefined) {
      throw new Error(`파일을 찾을 수 없습니다: ${relativePath}`)
    }
    return content
  }

  async writeFile(relativePath: string, content: string): Promise<void> {
    this.files.set(relativePath, content)
  }

  async exists(relativePath: string): Promise<boolean> {
    return this.files.has(relativePath)
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- MemoryFileAdapter.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/infra/MemoryFileAdapter.ts frontend/src/infra/MemoryFileAdapter.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add MemoryFileAdapter for tests

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: loadAssets Function (TDD)

**Files:**
- Create: `frontend/src/domain/loadAssets.ts`
- Test: `frontend/src/domain/loadAssets.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/loadAssets.spec.ts` (mirrors `tests/unit/infrastructure/test_asset_file_loader.py`):

```typescript
import { describe, it, expect } from 'vitest'
import { MemoryFileAdapter } from '@/infra/MemoryFileAdapter'
import { AssetType } from './Asset'
import { LiabilityType } from './Liability'
import { loadAssets } from './loadAssets'

const CASH_FILE = `# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
`

const MORTGAGE_FILE = `# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 대출 | 은행 | 100000000 | 3.0 | |
`

describe('loadAssets', () => {
  it('loads assets and liabilities from present files', async () => {
    const adapter = new MemoryFileAdapter(new Map([
      ['자산/현금예금.md', CASH_FILE],
      ['자산/부채/주택담보.md', MORTGAGE_FILE],
    ]))
    const result = await loadAssets(adapter)
    expect(result.assets).toHaveLength(1)
    expect(result.assets[0].name).toBe('토스 예금')
    expect(result.assets[0].type).toBe(AssetType.Cash)
    expect(result.liabilities).toHaveLength(1)
    expect(result.liabilities[0].name).toBe('대출')
    expect(result.liabilities[0].type).toBe(LiabilityType.Mortgage)
    expect(result.warnings).toEqual([])
  })

  it('returns empty when no files exist', async () => {
    const adapter = new MemoryFileAdapter()
    const result = await loadAssets(adapter)
    expect(result.assets).toEqual([])
    expect(result.liabilities).toEqual([])
    expect(result.warnings).toEqual([])
  })

  it('loads partial files (only some asset files present)', async () => {
    const adapter = new MemoryFileAdapter(new Map([
      ['자산/주식펀드.md', `# 주식/펀드

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| ETF | 키움 | 20000000 | |
`],
    ]))
    const result = await loadAssets(adapter)
    expect(result.assets).toHaveLength(1)
    expect(result.assets[0].name).toBe('ETF')
    expect(result.liabilities).toEqual([])
  })

  it('collects parse warnings without failing', async () => {
    const bad = `# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 잘못됨 | 은행 | 숫자아님 | |
`
    const adapter = new MemoryFileAdapter(new Map([['자산/현금예금.md', bad]]))
    const result = await loadAssets(adapter)
    expect(result.assets).toEqual([])
    expect(result.warnings.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- loadAssets.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/loadAssets.ts`:

```typescript
import type { FileAdapter } from '@/infra/FileAdapter'
import type { Asset } from './Asset'
import type { Liability } from './Liability'
import { ASSET_FILE_MAP, LIABILITY_FILE_MAP } from './AssetFileMap'
import { parseAssetTable } from './AssetTableParser'
import { parseLiabilityTable } from './LiabilityTableParser'

export interface LoadResult {
  assets: Asset[]
  liabilities: Liability[]
  warnings: string[]
}

export async function loadAssets(adapter: FileAdapter): Promise<LoadResult> {
  const assets: Asset[] = []
  const liabilities: Liability[] = []
  const warnings: string[] = []

  for (const [filename, type] of ASSET_FILE_MAP) {
    const path = `자산/${filename}`
    if (!(await adapter.exists(path))) continue
    try {
      const content = await adapter.readFile(path)
      const parsed = parseAssetTable(content, type)
      assets.push(...parsed.assets)
      warnings.push(...parsed.warnings)
    } catch (e) {
      warnings.push(`${filename} 로드 실패: ${(e as Error).message}`)
    }
  }

  for (const [filename, type] of LIABILITY_FILE_MAP) {
    const path = `자산/${filename}`
    if (!(await adapter.exists(path))) continue
    try {
      const content = await adapter.readFile(path)
      const parsed = parseLiabilityTable(content, type)
      liabilities.push(...parsed.liabilities)
      warnings.push(...parsed.warnings)
    } catch (e) {
      warnings.push(`${filename} 로드 실패: ${(e as Error).message}`)
    }
  }

  return { assets, liabilities, warnings }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- loadAssets.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/loadAssets.ts frontend/src/domain/loadAssets.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): add loadAssets loader using FileAdapter

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: LocalFileAdapter (browser implementation)

**Files:**
- Create: `frontend/src/infra/LocalFileAdapter.ts`

- [ ] **Step 1: Write the browser adapter**

Create `frontend/src/infra/LocalFileAdapter.ts`:

```typescript
import type { FileAdapter } from './FileAdapter'

/**
 * Browser File System Access API implementation.
 *
 * The directory handle is obtained via showDirectoryPicker() and persisted
 * in IndexedDB so the user doesn't re-grant permission each session.
 * Falls back gracefully on browsers without the API (caller checks availability).
 */
export class LocalFileAdapter implements FileAdapter {
  private dirHandle: FileSystemDirectoryHandle | null = null

  /** True if the browser supports the File System Access API. */
  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window
  }

  /** Prompt the user to pick the asset folder (grants read/write permission). */
  async requestPermission(): Promise<void> {
    if (!LocalFileAdapter.isSupported()) {
      throw new Error('이 브라우저는 폴더 접근을 지원하지 않습니다 (Chrome/Edge 권장)')
    }
    // @ts-expect-error showDirectoryPicker is not in lib.dom.d.ts for all versions
    this.dirHandle = await window.showDirectoryPicker()
  }

  /** Attach a previously-persisted handle (restored from IndexedDB). */
  setHandle(handle: FileSystemDirectoryHandle): void {
    this.dirHandle = handle
  }

  async readFile(relativePath: string): Promise<string> {
    const fileHandle = await this.resolveFile(relativePath)
    const file = await fileHandle.getFile()
    return file.text()
  }

  async writeFile(relativePath: string, content: string): Promise<void> {
    const fileHandle = await this.resolveFile(relativePath, { create: true })
    // @ts-expect-error createWritable is part of the writable file system API
    const writable = await fileHandle.createWritable()
    await writable.write(content)
    await writable.close()
  }

  async exists(relativePath: string): Promise<boolean> {
    try {
      await this.resolveFile(relativePath)
      return true
    } catch {
      return false
    }
  }

  private async resolveFile(
    relativePath: string,
    options?: { create?: boolean },
  ): Promise<FileSystemFileHandle> {
    if (!this.dirHandle) {
      throw new Error('폴더 권한이 부여되지 않았습니다. requestPermission()을 먼저 호출하세요.')
    }
    const parts = relativePath.split('/').filter(Boolean)
    let dir: FileSystemDirectoryHandle = this.dirHandle
    // All but the last segment are subdirectories (e.g. "자산/부채/주택담보.md")
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i])
    }
    return dir.getFileHandle(parts[parts.length - 1], options)
  }
}
```

- [ ] **Step 2: Verify build (type-check only — no runtime test in jsdom)**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/infra/LocalFileAdapter.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add LocalFileAdapter (File System Access API)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 5: Phase 2 Verification

- [ ] **Step 1: Run all domain + infra tests**

Run: `cd frontend && npm test -- src/domain/ src/infra/`
Expected: ALL PASS (28 domain + 4 MemoryFileAdapter + 4 loadAssets = 36 tests)

- [ ] **Step 2: Run full frontend test suite (regression check)**

Run: `cd frontend && npm test`
Expected: No new regressions beyond the pre-existing Dashboard failure.

- [ ] **Step 3: Build check**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 4: Final commit (verification marker)**

```bash
git commit --allow-empty --no-verify -m "test(infra-ts): Phase 2 file layer complete - loadAssets + adapters

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** FileAdapter abstraction (Task 1), LocalFileAdapter / File System Access API (Task 4), AssetFileLoader equivalent `loadAssets` (Task 3), test fake (Task 2) — all spec Sections 2 & 3 items covered.
- [x] **Placeholder scan:** No TBD/TODO; every code step has real code.
- [x] **Type consistency:** `FileAdapter` interface methods (`readFile`/`writeFile`/`exists`) match across `MemoryFileAdapter` and `LocalFileAdapter`; `loadAssets` uses the same `ASSET_FILE_MAP`/`LIABILITY_FILE_MAP` and parser functions defined in Phase 1.
- [x] **Porting fidelity:** `loadAssets.spec.ts` mirrors the Python `test_asset_file_loader.py` cases (mixed assets+liabilities, empty, partial, parse warnings).
- [x] **Testability:** Browser-only code (`LocalFileAdapter`) is isolated behind an interface so domain/loader logic is fully unit-testable in jsdom.
- [x] **TDD discipline:** Tasks 2 & 3 are full RED→GREEN; Tasks 1 & 4 are interface/adapter code verified by build (no runtime test possible in jsdom for browser APIs).

**Implementer note:** `LocalFileAdapter` uses `@ts-expect-error` for `showDirectoryPicker`/`createWritable` because lib.dom.d.ts coverage varies by TypeScript version. If the build errors with "unused @ts-expect-error", remove that directive for that line.
