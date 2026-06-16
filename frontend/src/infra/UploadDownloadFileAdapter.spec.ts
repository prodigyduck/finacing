import { describe, it, expect } from 'vitest'
import { UploadDownloadFileAdapter, filesFromInput } from './UploadDownloadFileAdapter'

describe('UploadDownloadFileAdapter', () => {
  it('round-trips set + read', async () => {
    const adapter = new UploadDownloadFileAdapter()
    adapter.setFiles(new Map([['자산/현금예금.md', '# cash']]))
    expect(await adapter.readFile('자산/현금예금.md')).toBe('# cash')
  })

  it('reports existence', async () => {
    const adapter = new UploadDownloadFileAdapter()
    adapter.setFiles(new Map([['a.md', 'x']]))
    expect(await adapter.exists('a.md')).toBe(true)
    expect(await adapter.exists('missing.md')).toBe(false)
  })

  it('throws on missing read', async () => {
    const adapter = new UploadDownloadFileAdapter()
    await expect(adapter.readFile('missing.md')).rejects.toThrow()
  })

  it('getAll returns a copy', () => {
    const adapter = new UploadDownloadFileAdapter()
    adapter.setFiles(new Map([['a.md', 'x']]))
    const all = adapter.getAll()
    all.set('b.md', 'y')
    expect(adapter.getAll().has('b.md')).toBe(false)
  })
})

describe('filesFromInput', () => {
  function fakeFile(path: string, content: string): File {
    const f = new File([content], path.split('/').pop() || path, { type: 'text/markdown' })
    Object.defineProperty(f, 'webkitRelativePath', { value: path, configurable: true })
    // jsdom File lacks .text(); add it for the unit test.
    Object.defineProperty(f, 'text', { value: async () => content, configurable: true })
    return f
  }

  it('strips the top folder and keeps .md files', async () => {
    const files = [
      fakeFile('my-vault/자산/현금예금.md', '# cash'),
      fakeFile('my-vault/자산/부채/주택담보.md', '# debt'),
    ]
    const result = await filesFromInput(files)
    expect(result.get('자산/현금예금.md')).toBe('# cash')
    expect(result.get('자산/부채/주택담보.md')).toBe('# debt')
  })

  it('drops non-markdown and macOS metadata', async () => {
    const files = [
      fakeFile('v/자산/현금예금.md', '# cash'),
      fakeFile('v/자산/image.png', 'binary'),
      fakeFile('v/__MACOSX/._현금예금.md', 'meta'),
      fakeFile('v/.DS_Store', 'meta'),
    ]
    const result = await filesFromInput(files)
    expect(result.size).toBe(1)
    expect(result.has('자산/현금예금.md')).toBe(true)
  })
})
