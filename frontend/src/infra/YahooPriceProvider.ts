import { createPriceQuote, type PriceQuote } from '@/domain/PriceQuote'
import type { PriceProvider } from './PriceProvider'

/** Injectable fetch so the provider is unit-testable in jsdom. */
export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

const DEFAULT_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart'
// Set VITE_YAHOO_CORS_PROXY at build time to route through a proxy.
const PROXY = (import.meta as { env?: { VITE_YAHOO_CORS_PROXY?: string } }).env?.VITE_YAHOO_CORS_PROXY ?? ''

export class YahooPriceProvider implements PriceProvider {
  constructor(private readonly fetchFn: FetchFn = (...a) => fetch(...a)) {}

  async fetchPrice(symbol: string): Promise<PriceQuote | undefined> {
    const url = `${PROXY}${DEFAULT_BASE}/${symbol}`
    try {
      const resp = await this.fetchFn(url)
      if (!resp.ok) return undefined
      const data = await resp.json()
      const meta = data?.chart?.result?.[0]?.meta
      if (!meta || typeof meta.regularMarketPrice !== 'number') return undefined
      return createPriceQuote({
        symbol,
        price: meta.regularMarketPrice,
        currency: meta.currency ?? 'KRW',
        source: 'yahoo',
      })
    } catch {
      return undefined
    }
  }
}
