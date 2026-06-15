export type ConflictPolicy = 'local-wins' | 'remote-wins'

export interface MergeResult {
  merged: Map<string, string>
  conflicts: string[]
}

/**
 * Merge two folder snapshots, resolving path conflicts by `policy`.
 * Always returns the list of conflicting paths (empty when none).
 */
export function mergeFolders(
  local: Map<string, string>,
  remote: Map<string, string>,
  policy: ConflictPolicy,
): MergeResult {
  const merged = new Map<string, string>(local)
  const conflicts: string[] = []

  for (const [path, remoteContent] of remote) {
    const localContent = merged.get(path)
    if (localContent !== undefined && localContent !== remoteContent) {
      conflicts.push(path)
      if (policy === 'remote-wins') {
        merged.set(path, remoteContent)
      }
    } else {
      merged.set(path, remoteContent)
    }
  }

  return { merged, conflicts }
}
