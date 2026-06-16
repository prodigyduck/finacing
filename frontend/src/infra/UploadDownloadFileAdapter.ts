import type { FileAdapter } from './FileAdapter'

/**
 * Fallback FileAdapter for browsers without the File System Access API
 * (Firefox, Safari). Instead of a persistent folder handle, the user
 * uploads files via an <input type=file webkitdirectory>, and writes
 * produce downloadable blobs the user saves manually.
 *
 * This keeps the app usable everywhere, at the cost of a less seamless
 * flow. The browser's directory upload flattens paths; we normalize
 * them so asset files land at `자산/...`.
 */
export class UploadDownloadFileAdapter implements FileAdapter {
  private files: Map<string, string> = new Map()

  /** In-memory store — populated by ingestFromInput or setFiles. */
  async readFile(relativePath: string): Promise<string> {
    const content = this.files.get(relativePath)
    if (content === undefined) {
      throw new Error(`파일을 찾을 수 없습니다: ${relativePath}`)
    }
    return content
  }

  async writeFile(relativePath: string, content: string): Promise<void> {
    this.files.set(relativePath, content)
    // Trigger a download so the user can persist the change (no folder write API).
    triggerDownload(relativePath, content)
  }

  async exists(relativePath: string): Promise<boolean> {
    return this.files.has(relativePath)
  }

  /** Bulk-set the file map (after parsing an <input> directory upload). */
  setFiles(files: Map<string, string>): void {
    this.files = new Map(files)
  }

  /** Snapshot of all files (for backup/download). */
  getAll(): Map<string, string> {
    return new Map(this.files)
  }
}

/** Parse an <input type="file" webkitdirectory> FileList into a path->content map. */
export async function filesFromInput(fileList: FileList | File[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  for (const file of Array.from(fileList)) {
    // webkitRelativePath includes the top folder name; strip it so paths
    // start at "자산/...". Also drop macOS metadata files.
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    const normalized = stripTopFolder(rel)
    if (!normalized.endsWith('.md')) continue
    if (normalized.startsWith('__MACOSX/') || normalized.includes('/.')) continue
    out.set(normalized, await file.text())
  }
  return out
}

function stripTopFolder(path: string): string {
  const parts = path.split('/')
  // If the path has a top folder and the file is under a subfolder, drop the top.
  if (parts.length > 1) return parts.slice(1).join('/')
  return path
}

function triggerDownload(path: string, content: string): void {
  if (typeof document === 'undefined') return
  const blob = new Blob([content], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = path.split('/').pop() || 'asset.md'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
