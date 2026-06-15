import type { FileAdapter } from './FileAdapter'

/**
 * Browser File System Access API implementation.
 *
 * The directory handle is obtained via showDirectoryPicker() and persisted
 * in IndexedDB so the user doesn't re-grant permission each session.
 * Falls back gracefully on browsers without the API (caller checks availability).
 */
export class LocalFileAdapter implements FileAdapter {
  private dirHandle: FileSystemDirectoryHandle | null = null

  /** True if the browser supports the File System Access API. */
  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window
  }

  /** Prompt the user to pick the asset folder (grants read/write permission). */
  async requestPermission(): Promise<void> {
    if (!LocalFileAdapter.isSupported()) {
      throw new Error('이 브라우저는 폴더 접근을 지원하지 않습니다 (Chrome/Edge 권장)')
    }
    this.dirHandle = await (window as unknown as {
      showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>
    }).showDirectoryPicker()
  }

  /** Attach a previously-persisted handle (restored from IndexedDB). */
  setHandle(handle: FileSystemDirectoryHandle): void {
    this.dirHandle = handle
  }

  async readFile(relativePath: string): Promise<string> {
    const fileHandle = await this.resolveFile(relativePath)
    const file = await fileHandle.getFile()
    return file.text()
  }

  async writeFile(relativePath: string, content: string): Promise<void> {
    const fileHandle = await this.resolveFile(relativePath, { create: true })
    const writable = await (fileHandle as unknown as {
      createWritable: () => Promise<{
        write: (data: string) => Promise<void>
        close: () => Promise<void>
      }>
    }).createWritable()
    await writable.write(content)
    await writable.close()
  }

  async exists(relativePath: string): Promise<boolean> {
    try {
      await this.resolveFile(relativePath)
      return true
    } catch {
      return false
    }
  }

  private async resolveFile(
    relativePath: string,
    options?: { create?: boolean },
  ): Promise<FileSystemFileHandle> {
    if (!this.dirHandle) {
      throw new Error('폴더 권한이 부여되지 않았습니다. requestPermission()을 먼저 호출하세요.')
    }
    const parts = relativePath.split('/').filter(Boolean)
    let dir: FileSystemDirectoryHandle = this.dirHandle
    // All but the last segment are subdirectories (e.g. "자산/부채/주택담보.md")
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i])
    }
    return dir.getFileHandle(parts[parts.length - 1], options)
  }
}
