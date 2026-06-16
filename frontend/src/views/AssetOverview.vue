<template>
  <v-container fluid class="pa-6" style="max-width: 1200px;">
    <div class="d-flex justify-space-between align-center mb-6">
      <div class="text-h4 font-weight-bold">통합 자산</div>
      <v-btn color="primary" variant="flat" size="small" :loading="assetsStore.loading" @click="assetsStore.load()">
        <v-icon start>mdi-refresh</v-icon>
        새로고침
      </v-btn>
    </div>

    <v-skeleton-loader v-if="assetsStore.loading && !assetsStore.snapshot" type="card" />

    <template v-else-if="assetsStore.snapshot">
      <SyncBar repo="me/assets" branch="main" />
      <AssetSummaryCards
        :total-assets="assetsStore.snapshot.totalAssets"
        :total-liabilities="assetsStore.snapshot.totalLiabilities"
        :net-worth="assetsStore.snapshot.netWorth"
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

    <v-alert v-if="assetsStore.error" type="error" variant="tonal" class="mt-4">
      데이터를 불러오지 못했어요. {{ assetsStore.error }}
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAssetsStore } from '@/stores/assetsStore'
import { AssetType } from '@/domain/Asset'
import AssetSummaryCards from '@/components/asset/AssetSummaryCards.vue'
import AssetDonutChart from '@/components/asset/AssetDonutChart.vue'
import AssetTreemapChart from '@/components/asset/AssetTreemapChart.vue'
import NetWorthTrendChart from '@/components/asset/NetWorthTrendChart.vue'
import SyncBar from '@/components/SyncBar.vue'

const router = useRouter()
const assetsStore = useAssetsStore()

const TYPE_LABELS: Record<AssetType, string> = {
  [AssetType.Cash]: '현금/예금',
  [AssetType.Stock]: '주식/펀드',
  [AssetType.RealEstate]: '부동산',
  [AssetType.Bond]: '채권',
  [AssetType.Crypto]: '암호화폐',
  [AssetType.Insurance]: '보험/연금',
  [AssetType.Other]: '기타',
}

// Aggregate assets by type for the donut/treemap charts.
const byType = computed(() => {
  const groups = new Map<AssetType, { total: number; count: number }>()
  for (const a of assetsStore.snapshot?.assets ?? []) {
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

onMounted(async () => {
  if (!assetsStore.connected) {
    router.replace('/onboarding')
    return
  }
  await assetsStore.load()
})
</script>
