import axios from 'axios'

// Reuse the same config as the history API client
const api = axios.create({
  baseURL: '',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

export interface AssetItem {
  name: string
  type: string
  value: number
  institution?: string
  description?: string
}

export interface LiabilityItem {
  name: string
  type: string
  value: number
  institution?: string
  interest_rate?: number
  description?: string
}

export interface AssetSnapshot {
  snapshot_date: string
  total_assets: number
  total_liabilities: number
  net_worth: number
  assets: AssetItem[]
  liabilities: LiabilityItem[]
  warnings: string[]
}

export interface AssetTypeSummary {
  type: string
  label: string
  total: number
  count: number
}

/** 백엔드는 금액을 문자열로 직렬화하므로 여기서 number로 정규화한다. */
function normalizeAmounts<T extends { value: number | string }>(rows: T[] | undefined): (T & { value: number })[] {
  return (rows ?? []).map((row) => ({ ...row, value: Number(row.value) }))
}

export async function fetchAssets(): Promise<AssetSnapshot> {
  const { data } = await api.get('/api/v1/assets')
  return {
    ...data,
    total_assets: Number(data.total_assets),
    total_liabilities: Number(data.total_liabilities),
    net_worth: Number(data.net_worth),
    assets: normalizeAmounts(data.assets),
    liabilities: normalizeAmounts(data.liabilities),
    warnings: data.warnings ?? [],
  } as AssetSnapshot
}

export async function fetchAssetsByType(): Promise<AssetTypeSummary[]> {
  const { data } = await api.get('/api/v1/assets/by-type')
  return (data ?? []).map((row: AssetTypeSummary) => ({
    ...row,
    total: Number(row.total),
  }))
}
