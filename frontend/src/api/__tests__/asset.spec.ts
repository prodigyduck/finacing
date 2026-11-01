import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  instance: { get: vi.fn(), put: vi.fn(), delete: vi.fn(), post: vi.fn() },
}))

vi.mock('axios', () => ({
  default: { create: vi.fn(() => mocks.instance) },
}))

import { upsertAssetRows, deleteAssetRow, fetchAssetHistory, syncVault } from '../asset'

describe('asset 변형 API 클라이언트', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('upsertAssetRows — fileKey 인코딩·x-api-key·스네이크 케이스 변환', async () => {
    mocks.instance.put.mockResolvedValue({ data: { written: 1, git: { ok: true, detail: '완료' } } })

    const result = await upsertAssetRows('주식펀드', [
      { name: '키움 계좌', value: 200000000, institution: '키움증권', note: 'ETF', interestRate: '3.2' },
    ])

    expect(mocks.instance.put).toHaveBeenCalledWith(
      '/api/v1/assets/%EC%A3%BC%EC%8B%9D%ED%8E%80%EB%93%9C',
      {
        rows: [
          { name: '키움 계좌', value: 200000000, institution: '키움증권', note: 'ETF', interest_rate: '3.2' },
        ],
      },
      { headers: { 'x-api-key': 'local-dev-only' } },
    )
    expect(result.git.ok).toBe(true)
  })

  it('deleteAssetRow — name 쿼리 파라미터', async () => {
    mocks.instance.delete.mockResolvedValue({ data: { deleted: true, git: { ok: true, detail: '' } } })

    await deleteAssetRow('기타자산', '금')

    expect(mocks.instance.delete).toHaveBeenCalledWith(
      '/api/v1/assets/%EA%B8%B0%ED%83%80%EC%9E%90%EC%82%B0',
      { params: { name: '금' }, headers: { 'x-api-key': 'local-dev-only' } },
    )
  })

  it('fetchAssetHistory — 금액 number 정규화', async () => {
    mocks.instance.get.mockResolvedValue({
      data: [
        {
          date: '2026-11-01T12:00:00+09:00',
          trigger: '주식펀드',
          totalAssets: '200000000',
          netWorth: '150000000',
          byType: { stock: '200000000' },
        },
      ],
    })

    const history = await fetchAssetHistory()

    expect(history[0].totalAssets).toBe(200000000)
    expect(history[0].netWorth).toBe(150000000)
    expect(history[0].byType.stock).toBe(200000000)
  })

  it('syncVault — POST + 키 헤더', async () => {
    mocks.instance.post.mockResolvedValue({ data: { git: { ok: true, detail: '완료' } } })

    await syncVault()

    expect(mocks.instance.post).toHaveBeenCalledWith(
      '/api/v1/assets/sync',
      null,
      { headers: { 'x-api-key': 'local-dev-only' } },
    )
  })
})
