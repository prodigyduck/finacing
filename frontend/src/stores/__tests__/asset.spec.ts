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
  upsertAssetRows: vi.fn().mockResolvedValue({ written: 1, git: { ok: true, detail: '완료' } }),
  deleteAssetRow: vi.fn().mockResolvedValue({ deleted: true, git: { ok: true, detail: '완료' } }),
  syncVault: vi.fn().mockResolvedValue({ git: { ok: true, detail: '완료' } }),
}))

import { upsertAssetRows, deleteAssetRow, syncVault } from '@/api/asset'

describe('AssetStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('has empty initial state', () => {
    const store = useAssetStore()
    expect(store.snapshot).toBeNull()
    expect(store.byType).toEqual([])
    expect(store.loading).toBe(false)
    expect(store.mutating).toBe(false)
    expect(store.mutationWarning).toBeNull()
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

  it('upsertRows calls API then refreshes snapshot', async () => {
    const store = useAssetStore()
    await store.upsertRows('주식펀드', [{ name: '키움 계좌', value: 200000000 }])

    expect(upsertAssetRows).toHaveBeenCalledWith('주식펀드', [{ name: '키움 계좌', value: 200000000 }])
    expect(store.snapshot).not.toBeNull() // 리프레시됨
    expect(store.mutating).toBe(false)
    expect(store.mutationWarning).toBeNull()
  })

  it('upsertRows — git 실패 시 mutationWarning 설정, 스냅샷은 갱신', async () => {
    vi.mocked(upsertAssetRows).mockResolvedValueOnce({
      written: 1,
      git: { ok: false, detail: 'push 실패: 네트워크' },
    })
    const store = useAssetStore()
    await store.upsertRows('주식펀드', [{ name: 'A', value: 1 }])

    expect(store.mutationWarning).toContain('push 실패')
    expect(store.snapshot).not.toBeNull()
  })

  it('removeRow calls delete API and refreshes', async () => {
    const store = useAssetStore()
    await store.removeRow('기타자산', '금')

    expect(deleteAssetRow).toHaveBeenCalledWith('기타자산', '금')
    expect(store.snapshot).not.toBeNull()
  })

  it('upsertRows failure sets error and rethrows', async () => {
    vi.mocked(upsertAssetRows).mockRejectedValueOnce(new Error('HTTP 403'))
    const store = useAssetStore()
    await expect(store.upsertRows('주식펀드', [{ name: 'A', value: 1 }])).rejects.toThrow('HTTP 403')
    expect(store.error).toBe('HTTP 403')
    expect(store.mutating).toBe(false)
  })

  it('syncVault success clears mutationWarning', async () => {
    const store = useAssetStore()
    store.mutationWarning = '이전 실패'
    await store.syncVault()
    expect(syncVault).toHaveBeenCalled()
    expect(store.mutationWarning).toBeNull()
  })
})
