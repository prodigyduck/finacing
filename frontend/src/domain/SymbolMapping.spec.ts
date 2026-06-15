import { describe, it, expect } from 'vitest'
import { MemoryFileAdapter } from '@/infra/MemoryFileAdapter'
import { parseSymbolMappings, loadSymbolMappings } from './SymbolMapping'

const MAP_FILE = `# 심볼 매핑

| 자산명 | 심볼 | 시장 |
|--------|------|------|
| 삼성전자 | 005930.KS | KOSPI |
| 애플 | AAPL | NASDAQ |
`

describe('parseSymbolMappings', () => {
  it('parses rows into mappings', () => {
    const { mappings } = parseSymbolMappings(MAP_FILE)
    expect(mappings).toHaveLength(2)
    expect(mappings[0].assetName).toBe('삼성전자')
    expect(mappings[0].symbol).toBe('005930.KS')
    expect(mappings[0].market).toBe('KOSPI')
  })

  it('market is optional', () => {
    const noMarket = `# x

| 자산명 | 심볼 | 시장 |
|--------|------|------|
| X | Y | |
`
    const { mappings } = parseSymbolMappings(noMarket)
    expect(mappings[0].market).toBeUndefined()
  })

  it('empty table returns no mappings', () => {
    const { mappings } = parseSymbolMappings('# x\n\n| 자산명 | 심볼 | 시장 |\n|---|---|---|\n')
    expect(mappings).toEqual([])
  })
})

describe('loadSymbolMappings', () => {
  it('returns empty list when file missing', async () => {
    const adapter = new MemoryFileAdapter()
    expect(await loadSymbolMappings(adapter)).toEqual([])
  })

  it('loads from 자산/심볼매핑.md', async () => {
    const adapter = new MemoryFileAdapter(new Map([['자산/심볼매핑.md', MAP_FILE]]))
    const mappings = await loadSymbolMappings(adapter)
    expect(mappings).toHaveLength(2)
    expect(mappings[0].assetName).toBe('삼성전자')
  })
})
