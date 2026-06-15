import { describe, it, expect, vi } from 'vitest'
import { getFreshPrice } from './getFreshPrice'
import { MemoryPriceProvider } from '@/infra/MemoryPriceProvider'
import { MemoryPriceCacheStore } from '@/infra/PriceCacheStore'

describe('getFreshPrice', () => {
  it('returns cached quote when fresh, without calling provider', async () => {
    const provider = new MemoryPriceProvider()
    const fetchSpy = vi.spyOn(provider, 'fetchPrice')
    const cache = new MemoryPriceCacheStore()
    const now = Date.now()
    await cache.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: new Date(now).toISOString(), source: 'mem' })

    const q = await getFreshPrice('AAPL', provider, cache, { nowMs: now + 1000 })
    expect(q?.price).toBe(190)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('fetches from provider when cache is missing', async () => {
    const provider = new MemoryPriceProvider()
    provider.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: 't', source: 'mem' })
    const cache = new MemoryPriceCacheStore()

    const q = await getFreshPrice('AAPL', provider, cache)
    expect(q?.price).toBe(190)
    expect((await cache.get('AAPL'))?.price).toBe(190) // cached after fetch
  })

  it('refetches when cache is stale', async () => {
    const provider = new MemoryPriceProvider()
    provider.set({ symbol: 'AAPL', price: 200, currency: 'USD', fetchedAt: 't', source: 'mem' })
    const cache = new MemoryPriceCacheStore()
    const staleNow = Date.now() + 70 * 60 * 1000
    await cache.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: new Date(0).toISOString(), source: 'mem' })

    const q = await getFreshPrice('AAPL', provider, cache, { nowMs: staleNow })
    expect(q?.price).toBe(200)
  })

  it('returns undefined when provider fails and cache is empty', async () => {
    const provider = new MemoryPriceProvider()
    const cache = new MemoryPriceCacheStore()
    expect(await getFreshPrice('UNKNOWN', provider, cache)).toBeUndefined()
  })
})
