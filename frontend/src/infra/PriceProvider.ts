import type { PriceQuote } from '@/domain/PriceQuote'

export interface PriceProvider {
  /** Fetch a price, or undefined if unavailable. */
  fetchPrice(symbol: string): Promise<PriceQuote | undefined>
}
