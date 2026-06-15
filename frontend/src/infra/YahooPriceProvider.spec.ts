import { describe, it, expect } from 'vitest'
import { YahooPriceProvider } from './YahooPriceProvider'

const okResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as Response

describe('YahooPriceProvider', () => {
  it('parses a valid quote', async () => {
    const fetchFn = async () => okResponse({
      chart: { result: [{ meta: { regularMarketPrice: 75000, currency: 'KRW' } }] },
    })
    const provider = new YahooPriceProvider(fetchFn)
    const q = await provider.fetchPrice('005930.KS')
    expect(q?.symbol).toBe('005930.KS')
    expect(q?.price).toBe(75000)
    expect(q?.currency).toBe('KRW')
    expect(q?.source).toBe('yahoo')
  })

  it('returns undefined on HTTP error', async () => {
    const fetchFn = async () => ({ ok: false, status: 429, json: async () => ({}) }) as Response
    const provider = new YahooPriceProvider(fetchFn)
    expect(await provider.fetchPrice('X')).toBeUndefined()
  })

  it('returns undefined on malformed body', async () => {
    const fetchFn = async () => okResponse({ unexpected: true })
    const provider = new YahooPriceProvider(fetchFn)
    expect(await provider.fetchPrice('X')).toBeUndefined()
  })

  it('returns undefined when fetch throws', async () => {
    const fetchFn = async () => { throw new Error('network') }
    const provider = new YahooPriceProvider(fetchFn)
    expect(await provider.fetchPrice('X')).toBeUndefined()
  })
})
