import { describe, it, expect } from 'vitest'
import { AssetType, createAsset } from './Asset'
import { LiabilityType, createLiability } from './Liability'
import { buildSnapshot } from './AssetSnapshot'

const asset = (name: string, value: number) =>
  createAsset({ name, type: AssetType.Cash, value })
const liability = (name: string, value: number) =>
  createLiability({ name, type: LiabilityType.Mortgage, value })

describe('buildSnapshot', () => {
  it('computes net worth as assets minus liabilities', () => {
    const snap = buildSnapshot([asset('A', 1000)], [liability('L', 300)])
    expect(snap.netWorth).toBe(700)
    expect(snap.totalAssets).toBe(1000)
    expect(snap.totalLiabilities).toBe(300)
  })

  it('assets-only: net worth equals total assets', () => {
    const snap = buildSnapshot([asset('A', 1000)], [])
    expect(snap.netWorth).toBe(1000)
  })

  it('empty: zero net worth', () => {
    const snap = buildSnapshot([], [])
    expect(snap.netWorth).toBe(0)
    expect(snap.totalAssets).toBe(0)
    expect(snap.totalLiabilities).toBe(0)
    expect(snap.assets).toEqual([])
  })

  it('defaults warnings to empty array', () => {
    const snap = buildSnapshot([asset('A', 100)], [])
    expect(snap.warnings).toEqual([])
  })

  it('accepts warnings', () => {
    const snap = buildSnapshot([asset('A', 100)], [], ['file X bad'])
    expect(snap.warnings).toEqual(['file X bad'])
  })

  it('snapshotDate is ISO date string (YYYY-MM-DD)', () => {
    const snap = buildSnapshot([asset('A', 100)], [])
    expect(snap.snapshotDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
