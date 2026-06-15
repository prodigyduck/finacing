import { describe, it, expect } from 'vitest'
import { AssetType, createAsset } from './Asset'

describe('AssetType', () => {
  it('has seven standard types', () => {
    const values = Object.values(AssetType)
    expect(values).toEqual(
      expect.arrayContaining([
        'cash', 'stock', 'real_estate', 'bond', 'crypto', 'insurance', 'other',
      ])
    )
    expect(values).toHaveLength(7)
  })
})

describe('createAsset', () => {
  it('creates a valid asset with defaults', () => {
    const asset = createAsset({ name: '토스 예금', type: AssetType.Cash, value: 50000000 })
    expect(asset.name).toBe('토스 예금')
    expect(asset.type).toBe(AssetType.Cash)
    expect(asset.value).toBe(50000000)
    expect(asset.institution).toBeUndefined()
    expect(asset.description).toBeUndefined()
  })

  it('creates with all fields', () => {
    const asset = createAsset({
      name: '토스 예금', type: AssetType.Cash, value: 50000000,
      institution: '토스뱅크', description: '비상금',
    })
    expect(asset.institution).toBe('토스뱅크')
    expect(asset.description).toBe('비상금')
  })

  it('rejects empty name', () => {
    expect(() => createAsset({ name: '', type: AssetType.Cash, value: 100 }))
      .toThrow('자산명은 비어있을 수 없습니다')
  })

  it('rejects whitespace-only name', () => {
    expect(() => createAsset({ name: '   ', type: AssetType.Cash, value: 100 }))
      .toThrow('자산명은 비어있을 수 없습니다')
  })

  it('rejects negative value', () => {
    expect(() => createAsset({ name: 'A', type: AssetType.Cash, value: -1 }))
      .toThrow('자산 가치는 음수일 수 없습니다')
  })

  it('allows zero value', () => {
    const asset = createAsset({ name: 'A', type: AssetType.Cash, value: 0 })
    expect(asset.value).toBe(0)
  })

  it('is immutable (frozen)', () => {
    const asset = createAsset({ name: 'A', type: AssetType.Cash, value: 100 })
    expect(Object.isFrozen(asset)).toBe(true)
  })
})
