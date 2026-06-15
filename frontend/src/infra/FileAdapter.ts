/**
 * Abstraction over a readable/writable asset folder.
 *
 * LocalFileAdapter implements this against the File System Access API.
 * MemoryFileAdapter implements this for tests.
 */
export interface FileAdapter {
  /** Read a file's text content. Throws if the file does not exist. */
  readFile(relativePath: string): Promise<string>

  /** Write text content to a file (creating it if needed). */
  writeFile(relativePath: string, content: string): Promise<void>

  /** Whether a file exists at the path. */
  exists(relativePath: string): Promise<boolean>
}
