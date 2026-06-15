import { setActivePinia, createPinia } from 'pinia'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useAssetStore } from '../asset'

vi.mock('@/api/asset', () => ({
  fetchAssets: vi.fn().mockResolvedValue({
    snapshot_date: '2026-06-15',
    total_assets: 1000000,
    total_liabilities: 300000,
    net_worth: 700000,
    assets: [],
    liabilities: [],
    warnings: [],
  }),
  fetchAssetsByType: vi.fn().mockResolvedValue([
    { type: 'cash', label: '현금/예금', total: 1000000, count: 1 },
  ]),
}))

describe('AssetStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('has empty initial state', () => {
    const store = useAssetStore()
    expect(store.snapshot).toBeNull()
    expect(store.byType).toEqual([])
    expect(store.loading).toBe(false)
  })

  it('fetchAssets populates snapshot', async () => {
    const store = useAssetStore()
    await store.fetchAssets()
    expect(store.snapshot).not.toBeNull()
    expect(store.snapshot!.net_worth).toBe(700000)
  })

  it('fetchAssetsByType populates byType', async () => {
    const store = useAssetStore()
    await store.fetchAssetsByType()
    expect(store.byType).toHaveLength(1)
    expect(store.byType[0].type).toBe('cash')
  })
})
