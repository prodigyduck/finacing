import { describe, it, expect } from 'vitest'
import { MemoryFileAdapter } from './MemoryFileAdapter'

describe('MemoryFileAdapter', () => {
  it('reads a written file', async () => {
    const adapter = new MemoryFileAdapter()
    await adapter.writeFile('자산/현금예금.md', '# hello')
    expect(await adapter.readFile('자산/현금예금.md')).toBe('# hello')
  })

  it('reports existence', async () => {
    const adapter = new MemoryFileAdapter()
    expect(await adapter.exists('x.md')).toBe(false)
    await adapter.writeFile('x.md', 'data')
    expect(await adapter.exists('x.md')).toBe(true)
  })

  it('throws on missing file read', async () => {
    const adapter = new MemoryFileAdapter()
    await expect(adapter.readFile('missing.md')).rejects.toThrow()
  })

  it('can be seeded from initial files', async () => {
    const adapter = new MemoryFileAdapter(new Map([['seed.md', 'seeded']]))
    expect(await adapter.readFile('seed.md')).toBe('seeded')
  })
})
