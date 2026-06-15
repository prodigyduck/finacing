import { describe, it, expect } from 'vitest'
import { MemoryPriceCacheStore } from './PriceCacheStore'
import type { PriceQuote } from '@/domain/PriceQuote'

const q = (symbol: string, price: number, fetchedAt: string): PriceQuote =>
  ({ symbol, price, currency: 'KRW', fetchedAt, source: 'yahoo' })

describe('MemoryPriceCacheStore', () => {
  it('returns undefined for a missing symbol', async () => {
    expect(await new MemoryPriceCacheStore().get('X')).toBeUndefined()
  })

  it('round-trips a set then get', async () => {
    const store = new MemoryPriceCacheStore()
    await store.set(q('AAPL', 190, '2026-06-16T00:00:00Z'))
    expect((await store.get('AAPL'))?.price).toBe(190)
  })

  it('isFresh is false when no cached entry', async () => {
    expect(await new MemoryPriceCacheStore().isFresh('X', Date.now())).toBe(false)
  })

  it('isFresh is true within TTL, false after', async () => {
    const store = new MemoryPriceCacheStore()
    const now = Date.now()
    await store.set(q('AAPL', 190, new Date(now).toISOString()))
    expect(await store.isFresh('AAPL', now + 30 * 60 * 1000)).toBe(true)   // +30m
    expect(await store.isFresh('AAPL', now + 70 * 60 * 1000)).toBe(false)  // +70m
  })
})
