import { defineStore } from 'pinia'
import {
  fetchAssets as apiFetchAssets,
  fetchAssetsByType as apiFetchAssetsByType,
  type AssetSnapshot,
  type AssetTypeSummary,
} from '@/api/asset'

export const useAssetStore = defineStore('asset', {
  state: () => ({
    snapshot: null as AssetSnapshot | null,
    byType: [] as AssetTypeSummary[],
    loading: false,
    error: null as string | null,
  }),
  actions: {
    async fetchAssets() {
      this.loading = true
      try {
        this.snapshot = await apiFetchAssets()
      } catch (e: any) {
        this.error = e.message
      } finally {
        this.loading = false
      }
    },
    async fetchAssetsByType() {
      try {
        this.byType = await apiFetchAssetsByType()
      } catch (e: any) {
        this.error = e.message
      }
    },
  },
})
