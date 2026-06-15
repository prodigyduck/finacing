<template>
  <v-container fluid class="pa-6" style="max-width: 1200px;">
    <div class="d-flex justify-space-between align-center mb-6">
      <div class="text-h4 font-weight-bold">통합 자산</div>
      <v-btn color="primary" variant="flat" size="small" :loading="assetStore.loading" @click="loadData">
        <v-icon start>mdi-refresh</v-icon>
        새로고침
      </v-btn>
    </div>

    <v-skeleton-loader v-if="assetStore.loading && !assetStore.snapshot" type="card" />
    <template v-else-if="assetStore.snapshot">
      <AssetSummaryCards
        :total-assets="assetStore.snapshot.total_assets"
        :total-liabilities="assetStore.snapshot.total_liabilities"
        :net-worth="assetStore.snapshot.net_worth"
      />
      <v-row dense class="mb-6">
        <v-col cols="12" md="6">
          <AssetDonutChart :data="assetStore.byType" />
        </v-col>
        <v-col cols="12" md="6">
          <AssetTreemapChart :data="assetStore.byType" />
        </v-col>
      </v-row>
      <NetWorthTrendChart />
    </template>

    <v-alert v-if="assetStore.error" type="error" variant="tonal" class="mt-4">
      데이터를 불러오지 못했어요. {{ assetStore.error }}
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useAssetStore } from '@/stores'
import AssetSummaryCards from '@/components/asset/AssetSummaryCards.vue'
import AssetDonutChart from '@/components/asset/AssetDonutChart.vue'
import AssetTreemapChart from '@/components/asset/AssetTreemapChart.vue'
import NetWorthTrendChart from '@/components/asset/NetWorthTrendChart.vue'

const assetStore = useAssetStore()

async function loadData() {
  await Promise.all([assetStore.fetchAssets(), assetStore.fetchAssetsByType()])
}

onMounted(loadData)
</script>
