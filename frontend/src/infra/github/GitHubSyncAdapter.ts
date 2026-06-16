import type { SyncAdapter } from '../SyncAdapter'

// Octokit is loaded dynamically on first authenticate() so the heavy
// dependency (~50KB gzipped) stays out of the initial bundle — sync is
// only used during onboarding / push / pull, not on dashboard load.
type OctokitInstance = {
  rest: {
    git: {
      getRef: (args: unknown) => Promise<{ data: { object: { sha: string } } }>
      getCommit: (args: unknown) => Promise<{ data: { tree: { sha: string } } }>
      createBlob: (args: unknown) => Promise<{ data: { sha: string } }>
      createTree: (args: unknown) => Promise<{ data: { sha: string } }>
      createCommit: (args: unknown) => Promise<{ data: { sha: string } }>
      updateRef: (args: unknown) => Promise<unknown>
      getTree: (args: unknown) => Promise<{
        data: { tree?: Array<{ type?: string; path?: string; sha?: string | null }> }
      }>
      getBlob: (args: unknown) => Promise<{ data: { content: string } }>
    }
  }
}

/**
 * Real GitHub sync via Octokit + the Git Data API.
 *
 * push: creates a single commit containing all files (tree-based).
 * pull: lists the tree and reads each .md file's content.
 *
 * Token is held in memory only; persistence is the caller's job (tokenStore).
 */
export class GitHubSyncAdapter implements SyncAdapter {
  private octokit: OctokitInstance | null = null

  async authenticate(token: string): Promise<void> {
    const { Octokit } = await import('@octokit/rest')
    this.octokit = new Octokit({ auth: token }) as unknown as OctokitInstance
  }

  isAuthenticated(): boolean {
    return this.octokit !== null
  }

  private require(): OctokitInstance {
    if (!this.octokit) {
      throw new Error('동기화 전 인증이 필요합니다. authenticate(token)을 먼저 호출하세요.')
    }
    return this.octokit
  }

  async push(
    files: Map<string, string>,
    repo: string,
    branch: string,
  ): Promise<{ sha: string }> {
    const octokit = this.require()
    const [owner, name] = repo.split('/')
    if (!owner || !name) throw new Error(`잘못된 저장소 형식: ${repo} (owner/name)`)

    // 1. Current commit + tree SHA of the branch
    const ref = await octokit.rest.git.getRef({ owner, repo: name, ref: `heads/${branch}` })
    const latestCommitSha = ref.data.object.sha
    const latestCommit = await octokit.rest.git.getCommit({ owner, repo: name, commit_sha: latestCommitSha })
    const baseTreeSha = latestCommit.data.tree.sha

    // 2. Build a tree of blobs (one per file)
    const tree: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = []
    for (const [path, content] of files) {
      const blob = await octokit.rest.git.createBlob({
        owner, repo: name,
        content: btoa(unescape(encodeURIComponent(content))),
        encoding: 'base64',
      })
      tree.push({ path, mode: '100644', type: 'blob', sha: blob.data.sha })
    }

    // 3. New tree on top of the base
    const newTree = await octokit.rest.git.createTree({ owner, repo: name, base_tree: baseTreeSha, tree })

    // 4. Commit pointing at the new tree
    const newCommit = await octokit.rest.git.createCommit({
      owner, repo: name,
      message: 'chore: sync asset data',
      tree: newTree.data.sha,
      parents: [latestCommitSha],
    })

    // 5. Move the branch ref to the new commit
    await octokit.rest.git.updateRef({ owner, repo: name, ref: `heads/${branch}`, sha: newCommit.data.sha })

    return { sha: newCommit.data.sha }
  }

  async pull(repo: string, branch: string): Promise<Map<string, string>> {
    const octokit = this.require()
    const [owner, name] = repo.split('/')
    if (!owner || !name) throw new Error(`잘못된 저장소 형식: ${repo}`)

    const ref = await octokit.rest.git.getRef({ owner, repo: name, ref: `heads/${branch}` })
    const commitSha = ref.data.object.sha
    const commit = await octokit.rest.git.getCommit({ owner, repo: name, commit_sha: commitSha })
    const tree = await octokit.rest.git.getTree({ owner, repo: name, tree_sha: commit.data.tree.sha, recursive: 'true' })

    const files = new Map<string, string>()
    for (const item of tree.data.tree ?? []) {
      if (item.type === 'blob' && item.path && item.path.endsWith('.md') && item.sha) {
        const blob = await octokit.rest.git.getBlob({ owner, repo: name, file_sha: item.sha })
        const content = decodeURIComponent(escape(atob(blob.data.content)))
        files.set(item.path, content)
      }
    }
    return files
  }
}
