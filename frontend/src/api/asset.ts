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

// --- 화면 편집 (변형 API) — 백엔드와 동일한 로컬 개발 키 사용 ---
const API_KEY = 'local-dev-only'

export interface AssetRowInput {
  name: string
  value: number
  institution?: string
  note?: string
  /** 부채 파일 전용 (예: "3.2") */
  interestRate?: string
}

export interface MutationResult {
  written?: number
  deleted?: boolean
  git: { ok: boolean; detail: string; committed?: boolean }
}

export async function upsertAssetRows(fileKey: string, rows: AssetRowInput[]): Promise<MutationResult> {
  const { data } = await api.put(
    `/api/v1/assets/${encodeURIComponent(fileKey)}`,
    {
      rows: rows.map((r) => ({
        name: r.name,
        value: r.value,
        institution: r.institution ?? '-',
        note: r.note ?? '',
        interest_rate: r.interestRate ?? null,
      })),
    },
    { headers: { 'x-api-key': API_KEY } },
  )
  return data
}

export async function deleteAssetRow(fileKey: string, name: string): Promise<MutationResult> {
  const { data } = await api.delete(`/api/v1/assets/${encodeURIComponent(fileKey)}`, {
    params: { name },
    headers: { 'x-api-key': API_KEY },
  })
  return data
}

export async function syncVault(): Promise<MutationResult> {
  const { data } = await api.post('/api/v1/assets/sync', null, { headers: { 'x-api-key': API_KEY } })
  return data
}

export interface AssetHistoryEntry {
  date: string
  trigger: string
  totalAssets: number
  netWorth: number
  byType: Record<string, number>
}

export async function fetchAssetHistory(limit = 365): Promise<AssetHistoryEntry[]> {
  const { data } = await api.get('/api/v1/assets/history', { params: { limit } })
  return (data ?? []).map((row: AssetHistoryEntry) => ({
    ...row,
    totalAssets: Number(row.totalAssets),
    netWorth: Number(row.netWorth),
    byType: Object.fromEntries(Object.entries(row.byType ?? {}).map(([k, v]) => [k, Number(v)])),
  }))
}
