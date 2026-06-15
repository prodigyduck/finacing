import type { Asset } from './Asset'
import type { Liability } from './Liability'

export interface AssetSnapshot {
  readonly totalAssets: number
  readonly totalLiabilities: number
  readonly netWorth: number
  readonly assets: Asset[]
  readonly liabilities: Liability[]
  readonly snapshotDate: string
  readonly warnings: string[]
}

export function buildSnapshot(
  assets: Asset[],
  liabilities: Liability[],
  warnings: string[] = [],
): AssetSnapshot {
  const totalAssets = assets.reduce((sum, a) => sum + a.value, 0)
  const totalLiabilities = liabilities.reduce((sum, l) => sum + l.value, 0)
  return Object.freeze({
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    assets,
    liabilities,
    snapshotDate: new Date().toISOString().slice(0, 10),
    warnings,
  })
}
