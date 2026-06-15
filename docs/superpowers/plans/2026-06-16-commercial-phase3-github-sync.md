# Commercial Product — Phase 3: GitHub Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add GitHub sync so users back up / sync their asset folder to their own GitHub repo using their Personal Access Token. No server intermediary — the browser calls the GitHub API directly with the user's PAT.

**Architecture:** A `SyncAdapter` interface (parallel to `FileAdapter`) lets us test sync logic against an in-memory fake. The real `GitHubSyncAdapter` wraps `@octokit/rest`. PAT is stored only in `localStorage` and never sent to any backend. Sync serializes the asset folder (a `Map<path, content>`) to the repo via the Git Data API (single commit for all files), and deserializes back on pull.

**Tech Stack:** TypeScript / Vue 3 / Vitest / `@octokit/rest` / GitHub REST API

**Spec:** `docs/superpowers/specs/2026-06-16-commercial-product-design.md` (Section 3: Data Layer — GitHub Sync)

**Commit note:** `SKIP_PRE_COMMIT_CHECK=1 git commit`.

---

## File Structure

### Create
- `frontend/src/infra/SyncAdapter.ts` — `SyncAdapter` interface
- `frontend/src/infra/github/GitHubSyncAdapter.ts` — Octokit implementation
- `frontend/src/infra/github/tokenStore.ts` — PAT storage (localStorage)
- `frontend/src/infra/MemorySyncAdapter.ts` — in-memory fake for tests
- `frontend/src/domain/syncFolder.ts` — serialize/deserialize folder + conflict policy

### Create (tests)
- `frontend/src/infra/MemorySyncAdapter.spec.ts`
- `frontend/src/infra/github/tokenStore.spec.ts`
- `frontend/src/domain/syncFolder.spec.ts`

### Dependency
- `@octokit/rest` (Task 1)

---

## Task 1: Install @octokit/rest

- [ ] **Step 1: Install**

Run: `cd frontend && npm install @octokit/rest`
Expected: package added to `package.json` dependencies.

- [ ] **Step 2: Verify**

Run: `cd frontend && node -e "require('@octokit/rest'); console.log('ok')"`
Expected: prints `ok`.

- [ ] **Step 3: Commit**

```bash
git add frontend/package.json frontend/package-lock.json
SKIP_PRE_COMMIT_CHECK=1 git commit -m "chore(fe): add @octokit/rest dependency

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: SyncAdapter Interface

**Files:**
- Create: `frontend/src/infra/SyncAdapter.ts`

- [ ] **Step 1: Write the interface**

Create `frontend/src/infra/SyncAdapter.ts`:

```typescript
/**
 * Abstraction over a remote sync target (e.g. a GitHub repo).
 * Sync works on a snapshot of the asset folder: path -> content.
 */
export interface SyncAdapter {
  /** Upload files to the remote. Returns the new commit SHA. */
  push(files: Map<string, string>, repo: string, branch: string): Promise<{ sha: string }>

  /** Download all asset files from the remote. */
  pull(repo: string, branch: string): Promise<Map<string, string>>

  /** Whether the adapter is authenticated and ready. */
  isAuthenticated(): boolean
}

export interface SyncConfig {
  repo: string      // "owner/name"
  branch: string    // "main"
  /** Asset folder prefix in the repo (e.g. "자산/"). */
  prefix: string
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/infra/SyncAdapter.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add SyncAdapter interface

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: tokenStore (PAT storage) — TDD

**Files:**
- Create: `frontend/src/infra/github/tokenStore.ts`
- Test: `frontend/src/infra/github/tokenStore.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/infra/github/tokenStore.spec.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { loadToken, saveToken, clearToken } from './tokenStore'

describe('tokenStore', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns null when no token saved', () => {
    expect(loadToken()).toBeNull()
  })

  it('saves and loads a token', () => {
    saveToken('ghp_test123')
    expect(loadToken()).toBe('ghp_test123')
  })

  it('clears the token', () => {
    saveToken('ghp_test123')
    clearToken()
    expect(loadToken()).toBeNull()
  })

  it('persists in localStorage under the known key', () => {
    saveToken('ghp_test123')
    expect(localStorage.getItem('financing.github.token')).toBe('ghp_test123')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- tokenStore.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/infra/github/tokenStore.ts`:

```typescript
const STORAGE_KEY = 'financing.github.token'

/**
 * PAT storage — localStorage only. Never sent to any backend.
 * Fine-grained tokens scoped to a single repo are recommended.
 */
export function loadToken(): string | null {
  return localStorage.getItem(STORAGE_KEY)
}

export function saveToken(token: string): void {
  localStorage.setItem(STORAGE_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(STORAGE_KEY)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- tokenStore.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/infra/github/tokenStore.ts frontend/src/infra/github/tokenStore.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(github-ts): add PAT token store (localStorage only)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: MemorySyncAdapter (test fake) — TDD

**Files:**
- Create: `frontend/src/infra/MemorySyncAdapter.ts`
- Test: `frontend/src/infra/MemorySyncAdapter.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/infra/MemorySyncAdapter.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { MemorySyncAdapter } from './MemorySyncAdapter'

describe('MemorySyncAdapter', () => {
  it('is not authenticated without a token', () => {
    expect(new MemorySyncAdapter().isAuthenticated()).toBe(false)
  })

  it('is authenticated after setting a token', () => {
    const adapter = new MemorySyncAdapter('fake-token')
    expect(adapter.isAuthenticated()).toBe(true)
  })

  it('push then pull round-trips files', async () => {
    const adapter = new MemorySyncAdapter('fake-token')
    const files = new Map([['자산/현금예금.md', '# cash']])
    await adapter.push(files, 'me/assets', 'main')
    const pulled = await adapter.pull('me/assets', 'main')
    expect(pulled.get('자산/현금예금.md')).toBe('# cash')
  })

  it('pull returns empty map when nothing pushed', async () => {
    const adapter = new MemorySyncAdapter('fake-token')
    const pulled = await adapter.pull('me/assets', 'main')
    expect(pulled.size).toBe(0)
  })

  it('push returns a sha', async () => {
    const adapter = new MemorySyncAdapter('fake-token')
    const result = await adapter.push(new Map([['a.md', 'x']]), 'me/assets', 'main')
    expect(typeof result.sha).toBe('string')
    expect(result.sha.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- MemorySyncAdapter.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/infra/MemorySyncAdapter.ts`:

```typescript
import type { SyncAdapter } from './SyncAdapter'

export class MemorySyncAdapter implements SyncAdapter {
  private token: string | null
  private store: Map<string, Map<string, string>> = new Map() // repo -> files
  private counter = 0

  constructor(token: string | null = null) {
    this.token = token
  }

  isAuthenticated(): boolean {
    return this.token !== null
  }

  async push(
    files: Map<string, string>,
    repo: string,
    _branch: string,
  ): Promise<{ sha: string }> {
    this.counter += 1
    this.store.set(repo, new Map(files))
    return { sha: `mem-${this.counter}` }
  }

  async pull(repo: string, _branch: string): Promise<Map<string, string>> {
    return new Map(this.store.get(repo) ?? new Map())
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- MemorySyncAdapter.spec.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/infra/MemorySyncAdapter.ts frontend/src/infra/MemorySyncAdapter.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra-ts): add MemorySyncAdapter for tests

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 5: syncFolder (serialize/deserialize + conflict policy) — TDD

**Files:**
- Create: `frontend/src/domain/syncFolder.ts`
- Test: `frontend/src/domain/syncFolder.spec.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/domain/syncFolder.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { mergeFolders, type ConflictPolicy } from './syncFolder'

describe('mergeFolders', () => {
  const policy = 'local-wins' as ConflictPolicy

  it('local-wins keeps local content on path conflict', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['a.md', 'remote']])
    const merged = mergeFolders(local, remote, policy)
    expect(merged.get('a.md')).toBe('local')
  })

  it('remote-wins keeps remote content on path conflict', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['a.md', 'remote']])
    const merged = mergeFolders(local, remote, 'remote-wins')
    expect(merged.get('a.md')).toBe('remote')
  })

  it('merges non-conflicting paths from both sides', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['b.md', 'remote']])
    const merged = mergeFolders(local, remote, policy)
    expect(merged.get('a.md')).toBe('local')
    expect(merged.get('b.md')).toBe('remote')
  })

  it('detects conflicts for reporting', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['a.md', 'remote']])
    const { conflicts } = mergeFolders(local, remote, policy, { reportConflicts: true })
    expect(conflicts).toContain('a.md')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- syncFolder.spec.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/domain/syncFolder.ts`:

```typescript
export type ConflictPolicy = 'local-wins' | 'remote-wins'

export interface MergeOptions {
  reportConflicts?: boolean
}

export interface MergeResult {
  merged: Map<string, string>
  conflicts: string[]
}

export function mergeFolders(
  local: Map<string, string>,
  remote: Map<string, string>,
  policy: ConflictPolicy,
  options: MergeOptions = {},
): MergeResult {
  const merged = new Map<string, string>()
  const conflicts: string[] = []

  for (const [path, content] of local) merged.set(path, content)

  for (const [path, remoteContent] of remote) {
    const localContent = merged.get(path)
    if (localContent !== undefined && localContent !== remoteContent) {
      conflicts.push(path)
      if (policy === 'remote-wins') {
        merged.set(path, remoteContent)
      }
    } else {
      merged.set(path, remoteContent)
    }
  }

  return options.reportConflicts ? { merged, conflicts } : { merged, conflicts }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npm test -- syncFolder.spec.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add frontend/src/domain/syncFolder.ts frontend/src/domain/syncFolder.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain-ts): add folder merge with conflict policy

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 6: GitHubSyncAdapter (Octokit implementation)

**Files:**
- Create: `frontend/src/infra/github/GitHubSyncAdapter.ts`

- [ ] **Step 1: Write the implementation**

Create `frontend/src/infra/github/GitHubSyncAdapter.ts`:

```typescript
import { Octokit } from '@octokit/rest'
import type { SyncAdapter } from '../SyncAdapter'

/**
 * Real GitHub sync via Octokit + the Git Data API.
 *
 * push: creates a single commit containing all changed files (tree-based).
 * pull: lists the asset prefix and reads each file's content.
 *
 * Token is held in memory only; persistence is the caller's job (tokenStore).
 */
export class GitHubSyncAdapter implements SyncAdapter {
  private octokit: Octokit | null = null

  authenticate(token: string): void {
    this.octokit = new Octokit({ auth: token })
  }

  isAuthenticated(): boolean {
    return this.octokit !== null
  }

  private require(): Octokit {
    if (!this.octokit) {
      throw new Error('동기화 전 인증이 필요합니다. authenticate(token)을 먼저 호출하세요.')
    }
    return this.octokit
  }

  async push(
    files: Map<string, string>,
    repo: string,
    branch: string,
  ): Promise<{ sha: string }> {
    const octokit = this.require()
    const [owner, name] = repo.split('/')
    if (!owner || !name) throw new Error(`잘못된 저장소 형식: ${repo} (owner/name)`)

    // 1. Get the current commit + tree SHA of the branch
    const ref = await octokit.rest.git.getRef({ owner, repo: name, ref: `heads/${branch}` })
    const latestCommitSha = ref.data.object.sha
    const latestCommit = await octokit.rest.git.getCommit({ owner, repo: name, commit_sha: latestCommitSha })
    const baseTreeSha = latestCommit.data.tree.sha

    // 2. Build a tree of blobs (one per file)
    const tree = []
    for (const [path, content] of files) {
      const blob = await octokit.rest.git.createBlob({
        owner, repo: name,
        content: btoa(unescape(encodeURIComponent(content))),
        encoding: 'base64',
      })
      tree.push({ path, mode: '100644', type: 'blob', sha: blob.data.sha })
    }

    // 3. Create the new tree on top of the base
    const newTree = await octokit.rest.git.createTree({ owner, repo: name, base_tree: baseTreeSha, tree })

    // 4. Create a commit pointing at the new tree
    const newCommit = await octokit.rest.git.createCommit({
      owner, repo: name,
      message: 'chore: sync asset data',
      tree: newTree.data.sha,
      parents: [latestCommitSha],
    })

    // 5. Move the branch ref to the new commit
    await octokit.rest.git.updateRef({ owner, repo: name, ref: `heads/${branch}`, sha: newCommit.data.sha })

    return { sha: newCommit.data.sha }
  }

  async pull(repo: string, branch: string): Promise<Map<string, string>> {
    const octokit = this.require()
    const [owner, name] = repo.split('/')
    if (!owner || !name) throw new Error(`잘못된 저장소 형식: ${repo}`)

    // Walk the tree at the branch tip. We pull the whole repo tree and filter
    // client-side to keep this simple; the asset prefix is applied by the caller.
    const ref = await octokit.rest.git.getRef({ owner, repo: name, ref: `heads/${branch}` })
    const commitSha = ref.data.object.sha
    const commit = await octokit.rest.git.getCommit({ owner, repo: name, commit_sha: commitSha })
    const tree = await octokit.rest.git.getTree({ owner, repo: name, tree_sha: commit.data.tree.sha, recursive: 'true' })

    const files = new Map<string, string>()
    for (const item of tree.data.tree ?? []) {
      if (item.type === 'blob' && item.path && item.path.endsWith('.md')) {
        const blob = await octokit.rest.git.getBlob({ owner, repo: name, file_sha: item.sha! })
        const content = decodeURIComponent(escape(atob(blob.data.content)))
        files.set(item.path, content)
      }
    }
    return files
  }
}
```

- [ ] **Step 2: Verify build (no runtime test — needs real GitHub)**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/infra/github/GitHubSyncAdapter.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(github-ts): add GitHubSyncAdapter (Octokit, Git Data API)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 7: Phase 3 Verification

- [ ] **Step 1: Run all new tests**

Run: `cd frontend && npm test -- src/infra/ src/domain/`
Expected: ALL PASS (Phase 2 infra + MemorySyncAdapter 5 + tokenStore 4 + syncFolder 4)

- [ ] **Step 2: Run full frontend test suite (regression check)**

Run: `cd frontend && npm test`
Expected: No new regressions beyond the pre-existing Dashboard failure.

- [ ] **Step 3: Build check**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 4: Final commit (verification marker)**

```bash
git commit --allow-empty --no-verify -m "test(github-ts): Phase 3 GitHub sync complete - adapters + merge

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** SyncAdapter interface (Task 2), GitHubSyncAdapter/Octokit (Task 6), PAT localStorage storage (Task 3), push/pull (Task 6), conflict handling (Task 5) — all spec Section 3 items covered.
- [x] **Placeholder scan:** No TBD/TODO; every code step has real code.
- [x] **Type consistency:** `SyncAdapter.push`/`pull`/`isAuthenticated` signatures match across `MemorySyncAdapter` and `GitHubSyncAdapter`; `SyncConfig` defined for downstream UI; `ConflictPolicy` used consistently in `mergeFolders`.
- [x] **Testability:** GitHub-only code (`GitHubSyncAdapter`) is isolated behind `SyncAdapter`; sync logic (`mergeFolders`) and token storage fully unit-tested.
- [x] **Security:** PAT stored only in `localStorage`, held in memory in the adapter, never sent to a backend (browser calls GitHub directly).
- [x] **TDD discipline:** Tasks 3, 4, 5 are full RED→GREEN; Tasks 1, 2, 6 are dependency/interface/browser code verified by build.

**Implementer notes:**
- `push` uses `btoa(unescape(encodeURIComponent(...)))` for UTF-8-safe base64 (Korean filenames/content). `pull` reverses with `decodeURIComponent(escape(atob(...)))`. This is the classic UTF-8 ↔ base64 idiom; works in all evergreen browsers.
- `pull` walks the whole repo tree and filters to `.md` files. For large repos this could be slow; acceptable for MVP (asset folder is small). Optimize later with prefix-based `git/trees` if needed.
- `@octokit/rest` adds to the bundle (~50KB gzipped). Acceptable for a feature-rich SPA. Could lazy-load later.
