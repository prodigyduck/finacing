import type { FileAdapter } from './FileAdapter'

export class MemoryFileAdapter implements FileAdapter {
  private files: Map<string, string>

  constructor(initial: Map<string, string> = new Map()) {
    this.files = new Map(initial)
  }

  async readFile(relativePath: string): Promise<string> {
    const content = this.files.get(relativePath)
    if (content === undefined) {
      throw new Error(`파일을 찾을 수 없습니다: ${relativePath}`)
    }
    return content
  }

  async writeFile(relativePath: string, content: string): Promise<void> {
    this.files.set(relativePath, content)
  }

  async exists(relativePath: string): Promise<boolean> {
    return this.files.has(relativePath)
  }
}
