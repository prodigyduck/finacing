import { AssetType, createAsset, type Asset } from './Asset'
import { extractTableRows, parseValue } from './tableParser'

const COLUMNS = 4

export function parseAssetTable(
  content: string,
  type: AssetType,
): { assets: Asset[]; warnings: string[] } {
  const assets: Asset[] = []
  const warnings: string[] = []
  for (const row of extractTableRows(content, COLUMNS)) {
    const [name, institution, valueStr, description] = row
    try {
      assets.push(
        createAsset({
          name: name.trim(),
          type,
          value: parseValue(valueStr),
          institution: institution.trim() || undefined,
          description: description.trim() || undefined,
        }),
      )
    } catch (e) {
      warnings.push(`행 파싱 실패 (${name}): ${(e as Error).message}`)
    }
  }
  return { assets, warnings }
}
