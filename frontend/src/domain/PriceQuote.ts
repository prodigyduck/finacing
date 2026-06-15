export interface PriceQuote {
  readonly symbol: string
  readonly price: number
  readonly currency: string
  readonly fetchedAt: string   // ISO timestamp
  readonly source: string
}

export function createPriceQuote(input: {
  symbol: string
  price: number
  currency?: string
  fetchedAt?: string
  source?: string
}): PriceQuote {
  if (!input.symbol || !input.symbol.trim()) {
    throw new Error('심볼은 비어있을 수 없습니다')
  }
  if (input.price < 0) {
    throw new Error('가격은 음수일 수 없습니다')
  }
  return Object.freeze({
    symbol: input.symbol,
    price: input.price,
    currency: input.currency ?? 'KRW',
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
    source: input.source ?? 'unknown',
  })
}
