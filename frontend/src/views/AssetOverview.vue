<template>
  <v-container fluid class="pa-6" style="max-width: 1200px;">
    <div class="d-flex justify-space-between align-center mb-6">
      <div class="text-h4 font-weight-bold">통합 자산</div>
      <v-btn color="primary" variant="flat" size="small" :loading="loading" @click="refresh">
        <v-icon start>mdi-refresh</v-icon>
        새로고침
      </v-btn>
    </div>

    <v-alert
      v-if="!assetsStore.connected"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-4"
    >
      브라우저 폴더가 연결되지 않아 서버의 Obsidian 자산 폴더 데이터를 표시합니다.
      로컬 편집·GitHub 동기화는 <router-link to="/onboarding">설정</router-link>에서 폴더를 연결하세요.
    </v-alert>

    <v-skeleton-loader v-if="loading && !snapshot" type="card" />

    <template v-else-if="snapshot">
      <SyncBar v-if="assetsStore.connected" repo="me/assets" branch="main" />
      <AssetSummaryCards
        :total-assets="snapshot.totalAssets"
        :total-liabilities="snapshot.totalLiabilities"
        :net-worth="snapshot.netWorth"
      />
      <v-row dense class="mb-6">
        <v-col cols="12" md="6">
          <AssetDonutChart :data="byType" />
        </v-col>
        <v-col cols="12" md="6">
          <AssetTreemapChart :data="byType" />
        </v-col>
      </v-row>
      <NetWorthTrendChart />
    </template>

    <v-alert v-if="error" type="error" variant="tonal" class="mt-4">
      데이터를 불러오지 못했어요. {{ error }}
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useAssetsStore } from '@/stores/assetsStore'
import { useAssetStore } from '@/stores/asset'
import { AssetType, type Asset } from '@/domain/Asset'
import { LiabilityType, type Liability } from '@/domain/Liability'
import { buildSnapshot, type AssetSnapshot } from '@/domain/AssetSnapshot'
import AssetSummaryCards from '@/components/asset/AssetSummaryCards.vue'
import AssetDonutChart from '@/components/asset/AssetDonutChart.vue'
import AssetTreemapChart from '@/components/asset/AssetTreemapChart.vue'
import NetWorthTrendChart from '@/components/asset/NetWorthTrendChart.vue'
import SyncBar from '@/components/SyncBar.vue'

const assetsStore = useAssetsStore()
const assetApiStore = useAssetStore()

const TYPE_LABELS: Record<AssetType, string> = {
  [AssetType.Cash]: '현금/예금',
  [AssetType.Stock]: '주식/펀드',
  [AssetType.RealEstate]: '부동산',
  [AssetType.Bond]: '채권',
  [AssetType.Crypto]: '암호화폐',
  [AssetType.Insurance]: '보험/연금',
  [AssetType.Other]: '기타',
}

/** 폴더 연결 시 폴더 스냅샷, 미연결 시 서버 API(동일 Obsidian 폴더를 서버가 읽음) 스냅샷 */
const snapshot = computed<AssetSnapshot | null>(() => {
  if (assetsStore.snapshot) return assetsStore.snapshot
  const api = assetApiStore.snapshot
  if (!api) return null
  const assets: Asset[] = api.assets.map((a) => ({ ...a, type: a.type as AssetType }))
  const liabilities: Liability[] = api.liabilities.map((l) => ({
    ...l,
    type: l.type as unknown as LiabilityType,
  }))
  return buildSnapshot(assets, liabilities, api.warnings ?? [])
})

const loading = computed(() => assetsStore.loading || assetApiStore.loading)
const error = computed(() => assetsStore.error || assetApiStore.error)

// Aggregate assets by type for the donut/treemap charts.
const byType = computed(() => {
  const groups = new Map<AssetType, { total: number; count: number }>()
  for (const a of snapshot.value?.assets ?? []) {
    const g = groups.get(a.type) ?? { total: 0, count: 0 }
    g.total += a.value
    g.count += 1
    groups.set(a.type, g)
  }
  return Array.from(groups.entries()).map(([type, g]) => ({
    type: type,
    label: TYPE_LABELS[type] ?? type,
    total: g.total,
    count: g.count,
  }))
})

async function refresh(): Promise<void> {
  if (assetsStore.connected) {
    await assetsStore.load()
    return
  }
  await assetApiStore.fetchAssets()
}

onMounted(refresh)
</script>
