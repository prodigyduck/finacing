import { defineStore } from 'pinia'
import {
  fetchAssets as apiFetchAssets,
  fetchAssetsByType as apiFetchAssetsByType,
  upsertAssetRows,
  deleteAssetRow,
  syncVault,
  type AssetSnapshot,
  type AssetTypeSummary,
  type AssetRowInput,
} from '@/api/asset'

export const useAssetStore = defineStore('asset', {
  state: () => ({
    snapshot: null as AssetSnapshot | null,
    byType: [] as AssetTypeSummary[],
    loading: false,
    error: null as string | null,
    /** 행 편집 등 변형 요청 진행 중 */
    mutating: false,
    /** 파일은 반영됐으나 git 동기화 실패 등 회복 필요 상태 */
    mutationWarning: null as string | null,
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
    /** 변형 공통 후처리 — 스냅샷 리프레시 + git 경고 반영 */
    async _refreshAfterMutation(result: { git: { ok: boolean; detail: string } }) {
      this.mutationWarning = result.git?.ok === false ? `옵시디언 동기화 실패: ${result.git.detail}` : null
      await Promise.all([this.fetchAssets(), this.fetchAssetsByType()])
    },
    async upsertRows(fileKey: string, rows: AssetRowInput[]) {
      this.mutating = true
      this.error = null
      try {
        const result = await upsertAssetRows(fileKey, rows)
        await this._refreshAfterMutation(result)
        return result
      } catch (e: any) {
        this.error = e.message
        throw e
      } finally {
        this.mutating = false
      }
    },
    async removeRow(fileKey: string, name: string) {
      this.mutating = true
      this.error = null
      try {
        const result = await deleteAssetRow(fileKey, name)
        await this._refreshAfterMutation(result)
        return result
      } catch (e: any) {
        this.error = e.message
        throw e
      } finally {
        this.mutating = false
      }
    },
    /** 수동 git 동기화 — 자동 푸시 실패 후 회복용 */
    async syncVault() {
      this.mutating = true
      try {
        const result = await syncVault()
        this.mutationWarning = result.git?.ok === false ? `옵시디언 동기화 실패: ${result.git.detail}` : null
        return result
      } catch (e: any) {
        this.error = e.message
        throw e
      } finally {
        this.mutating = false
      }
    },
  },
})
