import type { PriceQuote } from '@/domain/PriceQuote'

export interface PriceCacheStore {
  get(symbol: string): Promise<PriceQuote | undefined>
  set(quote: PriceQuote): Promise<void>
  /** Whether a cached quote for `symbol` is fresher than `maxAgeMs` at `nowMs`. */
  isFresh(symbol: string, nowMs: number, maxAgeMs?: number): Promise<boolean>
}

const DEFAULT_TTL_MS = 60 * 60 * 1000 // 1 hour

export class MemoryPriceCacheStore implements PriceCacheStore {
  private cache: Map<string, PriceQuote> = new Map()
  private ttlMs: number

  constructor(ttlMs: number = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs
  }

  async get(symbol: string): Promise<PriceQuote | undefined> {
    return this.cache.get(symbol)
  }

  async set(quote: PriceQuote): Promise<void> {
    this.cache.set(quote.symbol, quote)
  }

  async isFresh(symbol: string, nowMs: number, maxAgeMs: number = this.ttlMs): Promise<boolean> {
    const cached = this.cache.get(symbol)
    if (!cached) return false
    return nowMs - new Date(cached.fetchedAt).getTime() < maxAgeMs
  }
}
