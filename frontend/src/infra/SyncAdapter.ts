/**
 * Abstraction over a remote sync target (e.g. a GitHub repo).
 * Sync works on a snapshot of the asset folder: path -> content.
 */
export interface SyncAdapter {
  /** Upload files to the remote. Returns the new commit SHA. */
  push(files: Map<string, string>, repo: string, branch: string): Promise<{ sha: string }>

  /** Download all asset files from the remote. */
  pull(repo: string, branch: string): Promise<Map<string, string>>

  /** Whether the adapter is authenticated and ready. */
  isAuthenticated(): boolean
}

export interface SyncConfig {
  repo: string      // "owner/name"
  branch: string    // "main"
  /** Asset folder prefix in the repo (e.g. "자산/"). */
  prefix: string
}
