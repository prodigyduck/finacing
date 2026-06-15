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

export async function fetchAssets(): Promise<AssetSnapshot> {
  const { data } = await api.get('/api/v1/assets')
  return data
}

export async function fetchAssetsByType(): Promise<AssetTypeSummary[]> {
  const { data } = await api.get('/api/v1/assets/by-type')
  return data
}
