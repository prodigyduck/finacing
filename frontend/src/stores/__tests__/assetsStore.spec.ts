import { setActivePinia, createPinia } from 'pinia'
import { describe, it, expect, beforeEach } from 'vitest'
import { MemoryFileAdapter } from '@/infra/MemoryFileAdapter'
import { MemorySyncAdapter } from '@/infra/MemorySyncAdapter'
import { useAssetsStore } from '../assetsStore'

const CASH = `# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
`

describe('useAssetsStore', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('starts disconnected with empty snapshot', () => {
    const store = useAssetsStore()
    expect(store.connected).toBe(false)
    expect(store.snapshot).toBeNull()
  })

  it('connectFolder + load populates snapshot', async () => {
    const store = useAssetsStore()
    const files = new MemoryFileAdapter(new Map([['자산/현금예금.md', CASH]]))
    await store.connectFolder(files)
    await store.load()
    expect(store.connected).toBe(true)
    expect(store.snapshot).not.toBeNull()
    expect(store.snapshot?.totalAssets).toBe(50000000)
    expect(store.snapshot?.assets).toHaveLength(1)
  })

  it('load without connectFolder sets an error', async () => {
    const store = useAssetsStore()
    await store.load()
    expect(store.snapshot).toBeNull()
    expect(store.error).toBeTruthy()
  })

  it('tracks loading state', async () => {
    const store = useAssetsStore()
    const files = new MemoryFileAdapter(new Map([['자산/현금예금.md', CASH]]))
    await store.connectFolder(files)
    expect(store.loading).toBe(false)
    const p = store.load()
    expect(store.loading).toBe(true)
    await p
    expect(store.loading).toBe(false)
  })
})

const TWO_FILES = new Map([
  ['자산/현금예금.md', CASH],
  ['자산/주식펀드.md', `# 주식/펀드\n\n| 자산명 | 기관 | 가치(원) | 비고 |\n|---|---|---|---|\n| ETF | 키움 | 20000000 | |\n`],
])

describe('useAssetsStore sync', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('push sends current files to the sync adapter', async () => {
    const store = useAssetsStore()
    const sync = new MemorySyncAdapter('token')
    await store.connectFolder(new MemoryFileAdapter(TWO_FILES))
    store.attachSync(sync)
    await store.load()
    const result = await store.push('me/assets', 'main')
    expect(typeof result?.sha).toBe('string')
  })

  it('pull fetches files and reloads', async () => {
    const store = useAssetsStore()
    const sync = new MemorySyncAdapter('token')
    await sync.push(new Map([['자산/현금예금.md', CASH]]), 'me/assets', 'main')
    await store.connectFolder(new MemoryFileAdapter())
    store.attachSync(sync)
    await store.pull('me/assets', 'main')
    expect(store.snapshot?.assets).toHaveLength(1)
  })

  it('push without sync adapter sets an error', async () => {
    const store = useAssetsStore()
    await store.connectFolder(new MemoryFileAdapter(TWO_FILES))
    await store.push('me/assets', 'main')
    expect(store.error).toBeTruthy()
  })
})
