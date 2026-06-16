import { defineStore } from 'pinia'
import type { FileAdapter } from '@/infra/FileAdapter'
import type { SyncAdapter } from '@/infra/SyncAdapter'
import type { PriceProvider } from '@/infra/PriceProvider'
import type { PriceCacheStore } from '@/infra/PriceCacheStore'
import { loadAssets } from '@/domain/loadAssets'
import { buildSnapshot, type AssetSnapshot } from '@/domain/AssetSnapshot'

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
  },
})
