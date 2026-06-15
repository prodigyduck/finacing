import { describe, it, expect } from 'vitest'
import { MemorySyncAdapter } from './MemorySyncAdapter'

describe('MemorySyncAdapter', () => {
  it('is not authenticated without a token', () => {
    expect(new MemorySyncAdapter().isAuthenticated()).toBe(false)
  })

  it('is authenticated after setting a token', () => {
    const adapter = new MemorySyncAdapter('fake-token')
    expect(adapter.isAuthenticated()).toBe(true)
  })

  it('push then pull round-trips files', async () => {
    const adapter = new MemorySyncAdapter('fake-token')
    const files = new Map([['자산/현금예금.md', '# cash']])
    await adapter.push(files, 'me/assets', 'main')
    const pulled = await adapter.pull('me/assets', 'main')
    expect(pulled.get('자산/현금예금.md')).toBe('# cash')
  })

  it('pull returns empty map when nothing pushed', async () => {
    const adapter = new MemorySyncAdapter('fake-token')
    const pulled = await adapter.pull('me/assets', 'main')
    expect(pulled.size).toBe(0)
  })

  it('push returns a sha', async () => {
    const adapter = new MemorySyncAdapter('fake-token')
    const result = await adapter.push(new Map([['a.md', 'x']]), 'me/assets', 'main')
    expect(typeof result.sha).toBe('string')
    expect(result.sha.length).toBeGreaterThan(0)
  })
})
