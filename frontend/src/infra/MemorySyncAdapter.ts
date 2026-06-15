import type { SyncAdapter } from './SyncAdapter'

export class MemorySyncAdapter implements SyncAdapter {
  private token: string | null
  private store: Map<string, Map<string, string>> = new Map() // repo -> files
  private counter = 0

  constructor(token: string | null = null) {
    this.token = token
  }

  isAuthenticated(): boolean {
    return this.token !== null
  }

  async push(
    files: Map<string, string>,
    repo: string,
    _branch: string,
  ): Promise<{ sha: string }> {
    this.counter += 1
    this.store.set(repo, new Map(files))
    return { sha: `mem-${this.counter}` }
  }

  async pull(repo: string, _branch: string): Promise<Map<string, string>> {
    return new Map(this.store.get(repo) ?? new Map())
  }
}
