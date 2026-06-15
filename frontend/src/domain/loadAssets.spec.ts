import { describe, it, expect } from 'vitest'
import { MemoryFileAdapter } from '@/infra/MemoryFileAdapter'
import { AssetType } from './Asset'
import { LiabilityType } from './Liability'
import { loadAssets } from './loadAssets'

const CASH_FILE = `# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
`

const MORTGAGE_FILE = `# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 대출 | 은행 | 100000000 | 3.0 | |
`

describe('loadAssets', () => {
  it('loads assets and liabilities from present files', async () => {
    const adapter = new MemoryFileAdapter(new Map([
      ['자산/현금예금.md', CASH_FILE],
      ['자산/부채/주택담보.md', MORTGAGE_FILE],
    ]))
    const result = await loadAssets(adapter)
    expect(result.assets).toHaveLength(1)
    expect(result.assets[0].name).toBe('토스 예금')
    expect(result.assets[0].type).toBe(AssetType.Cash)
    expect(result.liabilities).toHaveLength(1)
    expect(result.liabilities[0].name).toBe('대출')
    expect(result.liabilities[0].type).toBe(LiabilityType.Mortgage)
    expect(result.warnings).toEqual([])
  })

  it('returns empty when no files exist', async () => {
    const adapter = new MemoryFileAdapter()
    const result = await loadAssets(adapter)
    expect(result.assets).toEqual([])
    expect(result.liabilities).toEqual([])
    expect(result.warnings).toEqual([])
  })

  it('loads partial files (only some asset files present)', async () => {
    const adapter = new MemoryFileAdapter(new Map([
      ['자산/주식펀드.md', `# 주식/펀드

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| ETF | 키움 | 20000000 | |
`],
    ]))
    const result = await loadAssets(adapter)
    expect(result.assets).toHaveLength(1)
    expect(result.assets[0].name).toBe('ETF')
    expect(result.liabilities).toEqual([])
  })

  it('collects parse warnings without failing', async () => {
    const bad = `# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 잘못됨 | 은행 | 숫자아님 | |
`
    const adapter = new MemoryFileAdapter(new Map([['자산/현금예금.md', bad]]))
    const result = await loadAssets(adapter)
    expect(result.assets).toEqual([])
    expect(result.warnings.length).toBeGreaterThan(0)
  })
})
