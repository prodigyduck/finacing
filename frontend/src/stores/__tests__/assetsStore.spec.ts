import { setActivePinia, createPinia } from 'pinia'
import { describe, it, expect, beforeEach } from 'vitest'
import { MemoryFileAdapter } from '@/infra/MemoryFileAdapter'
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
