import type { FileAdapter } from '@/infra/FileAdapter'
import { extractTableRows } from './tableParser'

export interface SymbolMapping {
  readonly assetName: string
  readonly symbol: string
  readonly market?: string
}

export function parseSymbolMappings(content: string): { mappings: SymbolMapping[] } {
  const mappings: SymbolMapping[] = []
  for (const [assetName, symbol, market] of extractTableRows(content, 3)) {
    const name = assetName.trim()
    const sym = symbol.trim()
    if (!name || !sym) continue
    const m = market.trim()
    mappings.push({ assetName: name, symbol: sym, market: m || undefined })
  }
  return { mappings }
}

export async function loadSymbolMappings(adapter: FileAdapter): Promise<SymbolMapping[]> {
  const path = '자산/심볼매핑.md'
  if (!(await adapter.exists(path))) return []
  return parseSymbolMappings(await adapter.readFile(path)).mappings
}
