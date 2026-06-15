import { describe, it, expect } from 'vitest'
import { MemoryPriceProvider } from './MemoryPriceProvider'

describe('MemoryPriceProvider', () => {
  it('returns undefined for unknown symbol', async () => {
    const provider = new MemoryPriceProvider()
    expect(await provider.fetchPrice('UNKNOWN')).toBeUndefined()
  })

  it('returns a seeded quote', async () => {
    const provider = new MemoryPriceProvider(new Map([
      ['005930.KS', { symbol: '005930.KS', price: 75000, currency: 'KRW', fetchedAt: 't', source: 'mem' }],
    ]))
    const q = await provider.fetchPrice('005930.KS')
    expect(q?.price).toBe(75000)
  })

  it('can set a quote dynamically', async () => {
    const provider = new MemoryPriceProvider()
    provider.set({ symbol: 'AAPL', price: 190, currency: 'USD', fetchedAt: 't', source: 'mem' })
    expect((await provider.fetchPrice('AAPL'))?.price).toBe(190)
  })
})
