import type { PriceProvider } from '@/infra/PriceProvider'
import type { PriceCacheStore } from '@/infra/PriceCacheStore'
import type { PriceQuote } from './PriceQuote'

export interface GetFreshPriceOptions {
  nowMs?: number
}

/** Return a fresh quote: cache-first, then fetch + cache. */
export async function getFreshPrice(
  symbol: string,
  provider: PriceProvider,
  cache: PriceCacheStore,
  options: GetFreshPriceOptions = {},
): Promise<PriceQuote | undefined> {
  const nowMs = options.nowMs ?? Date.now()
  if (await cache.isFresh(symbol, nowMs)) {
    return cache.get(symbol)
  }
  const quote = await provider.fetchPrice(symbol)
  if (quote) await cache.set(quote)
  return quote
}
