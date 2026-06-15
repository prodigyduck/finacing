import { describe, it, expect } from 'vitest'
import { mergeFolders, type ConflictPolicy } from './syncFolder'

describe('mergeFolders', () => {
  const policy = 'local-wins' as ConflictPolicy

  it('local-wins keeps local content on path conflict', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['a.md', 'remote']])
    const { merged } = mergeFolders(local, remote, policy)
    expect(merged.get('a.md')).toBe('local')
  })

  it('remote-wins keeps remote content on path conflict', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['a.md', 'remote']])
    const { merged } = mergeFolders(local, remote, 'remote-wins')
    expect(merged.get('a.md')).toBe('remote')
  })

  it('merges non-conflicting paths from both sides', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['b.md', 'remote']])
    const { merged } = mergeFolders(local, remote, policy)
    expect(merged.get('a.md')).toBe('local')
    expect(merged.get('b.md')).toBe('remote')
  })

  it('detects conflicts for reporting', () => {
    const local = new Map([['a.md', 'local']])
    const remote = new Map([['a.md', 'remote']])
    const { conflicts } = mergeFolders(local, remote, policy)
    expect(conflicts).toContain('a.md')
  })
})
