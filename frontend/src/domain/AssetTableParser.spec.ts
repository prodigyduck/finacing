import { describe, it, expect } from 'vitest'
import { AssetType } from './Asset'
import { parseAssetTable } from './AssetTableParser'

const SIMPLE = `# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
| 주거래 예금 | 국민은행 | 30000000 | 생활비 |
`

const EMPTY = `# 채권

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
`

const NO_TABLE = `# 메모만

테이블이 없습니다.
`

const BAD = `# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 유효 | 은행 | 10000 | |
| 잘못됨 | 은행 | 숫자아님 | |
`

const COMMAS = `# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| A | B | 50,000,000원 | |
`

describe('parseAssetTable', () => {
  it('parses multiple rows', () => {
    const { assets, warnings } = parseAssetTable(SIMPLE, AssetType.Cash)
    expect(assets).toHaveLength(2)
    expect(assets[0].name).toBe('토스 예금')
    expect(assets[0].value).toBe(50000000)
    expect(assets[0].institution).toBe('토스뱅크')
    expect(assets[0].description).toBe('비상금')
    expect(assets[0].type).toBe(AssetType.Cash)
  })

  it('empty table returns empty list', () => {
    const { assets } = parseAssetTable(EMPTY, AssetType.Bond)
    expect(assets).toEqual([])
  })

  it('no table returns empty list', () => {
    const { assets } = parseAssetTable(NO_TABLE, AssetType.Cash)
    expect(assets).toEqual([])
  })

  it('invalid value row is skipped with warning', () => {
    const { assets, warnings } = parseAssetTable(BAD, AssetType.Cash)
    expect(assets).toHaveLength(1)
    expect(assets[0].name).toBe('유효')
    expect(warnings).toHaveLength(1)
  })

  it('strips commas and units from value', () => {
    const { assets } = parseAssetTable(COMMAS, AssetType.Cash)
    expect(assets[0].value).toBe(50000000)
  })
})
