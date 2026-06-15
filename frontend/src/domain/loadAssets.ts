import type { FileAdapter } from '@/infra/FileAdapter'
import type { Asset } from './Asset'
import type { Liability } from './Liability'
import { ASSET_FILE_MAP, LIABILITY_FILE_MAP } from './AssetFileMap'
import { parseAssetTable } from './AssetTableParser'
import { parseLiabilityTable } from './LiabilityTableParser'

export interface LoadResult {
  assets: Asset[]
  liabilities: Liability[]
  warnings: string[]
}

export async function loadAssets(adapter: FileAdapter): Promise<LoadResult> {
  const assets: Asset[] = []
  const liabilities: Liability[] = []
  const warnings: string[] = []

  for (const [filename, type] of ASSET_FILE_MAP) {
    const path = `자산/${filename}`
    if (!(await adapter.exists(path))) continue
    try {
      const content = await adapter.readFile(path)
      const parsed = parseAssetTable(content, type)
      assets.push(...parsed.assets)
      warnings.push(...parsed.warnings)
    } catch (e) {
      warnings.push(`${filename} 로드 실패: ${(e as Error).message}`)
    }
  }

  for (const [filename, type] of LIABILITY_FILE_MAP) {
    const path = `자산/${filename}`
    if (!(await adapter.exists(path))) continue
    try {
      const content = await adapter.readFile(path)
      const parsed = parseLiabilityTable(content, type)
      liabilities.push(...parsed.liabilities)
      warnings.push(...parsed.warnings)
    } catch (e) {
      warnings.push(`${filename} 로드 실패: ${(e as Error).message}`)
    }
  }

  return { assets, liabilities, warnings }
}
