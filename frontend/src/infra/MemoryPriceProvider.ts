import type { PriceQuote } from '@/domain/PriceQuote'
import type { PriceProvider } from './PriceProvider'

export class MemoryPriceProvider implements PriceProvider {
  private quotes: Map<string, PriceQuote>

  constructor(initial: Map<string, PriceQuote> = new Map()) {
    this.quotes = new Map(initial)
  }

  async fetchPrice(symbol: string): Promise<PriceQuote | undefined> {
    return this.quotes.get(symbol)
  }

  set(quote: PriceQuote): void {
    this.quotes.set(quote.symbol, quote)
  }
}
