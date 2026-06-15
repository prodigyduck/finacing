const STORAGE_KEY = 'financing.github.token'

/**
 * Minimal Storage-like interface so we can inject an in-memory fake in tests.
 */
export interface TokenStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Default storage: window.localStorage (browser) or global (Node). */
function defaultStorage(): TokenStorage {
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  return (globalThis as { localStorage: TokenStorage }).localStorage
}

/**
 * PAT storage — localStorage only. Never sent to any backend.
 * Fine-grained tokens scoped to a single repo are recommended.
 *
 * Pass an explicit `storage` only for testing.
 */
export function loadToken(storage: TokenStorage = defaultStorage()): string | null {
  return storage.getItem(STORAGE_KEY)
}

export function saveToken(token: string, storage: TokenStorage = defaultStorage()): void {
  storage.setItem(STORAGE_KEY, token)
}

export function clearToken(storage: TokenStorage = defaultStorage()): void {
  storage.removeItem(STORAGE_KEY)
}

/** Test helper: a simple in-memory TokenStorage. */
export class MemoryTokenStorage implements TokenStorage {
  private map = new Map<string, string>()
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
  clear(): void {
    this.map.clear()
  }
}
