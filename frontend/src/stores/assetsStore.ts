import { defineStore } from 'pinia'
import type { FileAdapter } from '@/infra/FileAdapter'
import type { SyncAdapter } from '@/infra/SyncAdapter'
import type { PriceProvider } from '@/infra/PriceProvider'
import type { PriceCacheStore } from '@/infra/PriceCacheStore'
import { loadAssets } from '@/domain/loadAssets'
import { buildSnapshot, type AssetSnapshot } from '@/domain/AssetSnapshot'
import { ASSET_FILE_MAP, LIABILITY_FILE_MAP } from '@/domain/AssetFileMap'

interface AssetsState {
  fileAdapter: FileAdapter | null
  syncAdapter: SyncAdapter | null
  priceProvider: PriceProvider | null
  priceCache: PriceCacheStore | null
  snapshot: AssetSnapshot | null
  connected: boolean
  loading: boolean
  syncing: boolean
  error: string | null
}

export const useAssetsStore = defineStore('assets', {
  state: (): AssetsState => ({
    fileAdapter: null,
    syncAdapter: null,
    priceProvider: null,
    priceCache: null,
    snapshot: null,
    connected: false,
    loading: false,
    syncing: false,
    error: null,
  }),
  actions: {
    /** Attach a (possibly real LocalFileAdapter) folder adapter. */
    connectFolder(adapter: FileAdapter): Promise<void> {
      this.fileAdapter = adapter
      this.connected = true
      this.error = null
      return Promise.resolve()
    },

    attachSync(adapter: SyncAdapter): void {
      this.syncAdapter = adapter
    },

    attachPrice(provider: PriceProvider, cache: PriceCacheStore): void {
      this.priceProvider = provider
      this.priceCache = cache
    },

    /** Load assets from the connected folder and build a snapshot. */
    async load(): Promise<void> {
      if (!this.fileAdapter) {
        this.error = '폴더가 연결되지 않았습니다.'
        return
      }
      this.loading = true
      this.error = null
      try {
        const { assets, liabilities, warnings } = await loadAssets(this.fileAdapter)
        this.snapshot = buildSnapshot(assets, liabilities, warnings)
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.loading = false
      }
    },

    /** Push the current folder contents to the remote. */
    async push(repo: string, branch: string): Promise<{ sha: string } | undefined> {
      if (!this.syncAdapter || !this.fileAdapter) {
        this.error = '동기화 또는 폴더가 연결되지 않았습니다.'
        return undefined
      }
      this.syncing = true
      this.error = null
      try {
        const files = await this.collectFolder()
        return await this.syncAdapter.push(files, repo, branch)
      } catch (e) {
        this.error = (e as Error).message
        return undefined
      } finally {
        this.syncing = false
      }
    },

    /** Pull remote files into the local folder and reload. */
    async pull(repo: string, branch: string): Promise<void> {
      if (!this.syncAdapter || !this.fileAdapter) {
        this.error = '동기화 또는 폴더가 연결되지 않았습니다.'
        return
      }
      this.syncing = true
      this.error = null
      try {
        const remote = await this.syncAdapter.pull(repo, branch)
        for (const [path, content] of remote) {
          await this.fileAdapter.writeFile(path, content)
        }
        await this.load()
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.syncing = false
      }
    },

    /** Read every known asset/liability file that exists into a path->content map. */
    async collectFolder(): Promise<Map<string, string>> {
      const files = new Map<string, string>()
      const adapter = this.fileAdapter
      if (!adapter) return files
      for (const [name] of ASSET_FILE_MAP) {
        const path = `자산/${name}`
        if (await adapter.exists(path)) files.set(path, await adapter.readFile(path))
      }
      for (const [name] of LIABILITY_FILE_MAP) {
        const path = `자산/${name}`
        if (await adapter.exists(path)) files.set(path, await adapter.readFile(path))
      }
      const symbolPath = '자산/심볼매핑.md'
      if (await adapter.exists(symbolPath)) files.set(symbolPath, await adapter.readFile(symbolPath))
      return files
    },
  },
})
