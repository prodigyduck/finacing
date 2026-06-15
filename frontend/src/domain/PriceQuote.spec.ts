import { describe, it, expect } from 'vitest'
import { createPriceQuote } from './PriceQuote'

describe('createPriceQuote', () => {
  it('creates a quote with defaults', () => {
    const q = createPriceQuote({ symbol: '005930.KS', price: 75000 })
    expect(q.symbol).toBe('005930.KS')
    expect(q.price).toBe(75000)
    expect(q.currency).toBe('KRW')
    expect(q.source).toBe('unknown')
  })

  it('creates with all fields', () => {
    const q = createPriceQuote({
      symbol: 'AAPL', price: 190.5, currency: 'USD',
      fetchedAt: '2026-06-16T00:00:00Z', source: 'yahoo',
    })
    expect(q.currency).toBe('USD')
    expect(q.source).toBe('yahoo')
  })

  it('rejects empty symbol', () => {
    expect(() => createPriceQuote({ symbol: '', price: 100 })).toThrow('심볼은 비어있을 수 없습니다')
  })

  it('rejects negative price', () => {
    expect(() => createPriceQuote({ symbol: 'X', price: -1 })).toThrow('가격은 음수일 수 없습니다')
  })
})
