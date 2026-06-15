import { describe, it, expect, beforeEach } from 'vitest'
import { loadToken, saveToken, clearToken, MemoryTokenStorage } from './tokenStore'

describe('tokenStore', () => {
  let storage: MemoryTokenStorage

  beforeEach(() => {
    storage = new MemoryTokenStorage()
  })

  it('returns null when no token saved', () => {
    expect(loadToken(storage)).toBeNull()
  })

  it('saves and loads a token', () => {
    saveToken('ghp_test123', storage)
    expect(loadToken(storage)).toBe('ghp_test123')
  })

  it('clears the token', () => {
    saveToken('ghp_test123', storage)
    clearToken(storage)
    expect(loadToken(storage)).toBeNull()
  })

  it('persists under the known key', () => {
    saveToken('ghp_test123', storage)
    expect(storage.getItem('financing.github.token')).toBe('ghp_test123')
  })
})
