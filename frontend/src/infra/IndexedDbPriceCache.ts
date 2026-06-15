import type { PriceQuote } from '@/domain/PriceQuote'
import type { PriceCacheStore } from './PriceCacheStore'

const DB_NAME = 'financing'
const STORE = 'priceCache'
const DEFAULT_TTL_MS = 60 * 60 * 1000

/**
 * IndexedDB-backed price cache. Opens the DB lazily and tolerates
 * environments without IndexedDB (returns not-fresh / undefined).
 */
export class IndexedDbPriceCache implements PriceCacheStore {
  private dbPromise: Promise<IDBDatabase | null> | null = null

  constructor(private ttlMs: number = DEFAULT_TTL_MS) {}

  private open(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise
    this.dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE, { keyPath: 'symbol' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    })
    return this.dbPromise
  }

  private async withStore<T>(
    mode: IDBTransactionMode,
    fn: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T | undefined> {
    const db = await this.open()
    if (!db) return undefined
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, mode)
      const store = tx.objectStore(STORE)
      const req = fn(store)
      req.onsuccess = () => resolve(req.result as T)
      req.onerror = () => resolve(undefined)
    })
  }

  async get(symbol: string): Promise<PriceQuote | undefined> {
    return this.withStore<PriceQuote>('readonly', (s) => s.get(symbol) as IDBRequest<PriceQuote>)
  }

  async set(quote: PriceQuote): Promise<void> {
    await this.withStore('readwrite', (s) => s.put(quote))
  }

  async isFresh(symbol: string, nowMs: number, maxAgeMs: number = this.ttlMs): Promise<boolean> {
    const cached = await this.get(symbol)
    if (!cached) return false
    return nowMs - new Date(cached.fetchedAt).getTime() < maxAgeMs
  }
}
