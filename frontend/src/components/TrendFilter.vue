<template>
  <v-card rounded="lg" variant="flat" class="pa-4 mb-4">
    <!-- Row 1: Period + Chart Type -->
    <div class="d-flex align-center ga-3 mb-3">
      <!-- Period Selector -->
      <v-btn-toggle
        v-model="localPeriod"
        mandatory
        color="primary"
        variant="outlined"
        density="compact"
        class="rounded-lg"
      >
        <v-btn value="3M" class="text-caption">3M</v-btn>
        <v-btn value="6M" class="text-caption">6M</v-btn>
        <v-btn value="1Y" class="text-caption">1Y</v-btn>
        <v-btn value="All" class="text-caption">All</v-btn>
      </v-btn-toggle>

      <!-- Chart Type Selector -->
      <v-btn-group density="compact">
        <v-btn
          icon
          :color="localChartType === 'line' ? 'primary' : 'default'"
          @click="localChartType = 'line'"
        >
          <v-icon>mdi-chart-line</v-icon>
        </v-btn>
        <v-btn
          icon
          :color="localChartType === 'area' ? 'primary' : 'default'"
          @click="localChartType = 'area'"
        >
          <v-icon>mdi-chart-area</v-icon>
        </v-btn>
        <v-btn
          icon
          :color="localChartType === 'candlestick' ? 'primary' : 'default'"
          @click="localChartType = 'candlestick'"
        >
          <v-icon>mdi-finance</v-icon>
        </v-btn>
      </v-btn-group>
    </div>

    <!-- Row 2: Source Selector -->
    <div class="d-flex align-center ga-3">
      <v-select
        v-model="selectedSource"
        :items="availableSources"
        label="비교할 데이터 추가"
        density="compact"
        hide-details
        style="max-width: 300px"
        :disabled="availableSources.length === 0"
      >
        <template v-slot:prepend-inner>
          <v-icon>mdi-database-search</v-icon>
        </template>
      </v-select>
      <v-btn
        color="primary"
        size="small"
        :disabled="!selectedSource"
        @click="handleAddSource"
      >
        <v-icon start>mdi-plus</v-icon>
        추가
      </v-btn>
      <v-spacer />
      <v-chip v-if="trendStore.comparisonSources.length" size="small" class="text-caption">
        {{ trendStore.comparisonSources.length }}개 선택됨
      </v-chip>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useTrendStore, type ComparisonSource } from '@/stores/trend'

const trendStore = useTrendStore()

// Local state for two-way binding
const localPeriod = ref(trendStore.period)
const localChartType = ref(trendStore.chartType)
const selectedSource = ref<string | null>(null)

// Sync with store
watch(localPeriod, (val) => { trendStore.period = val })
watch(localChartType, (val) => { trendStore.chartType = val })
watch(() => trendStore.period, (val) => { localPeriod.value = val })
watch(() => trendStore.chartType, (val) => { localChartType.value = val })

// Available sources (would come from history store in real implementation)
const availableSources = computed(() => {
  // This would be populated from actual accounts
  return [
    { title: '계좌 A', value: 'account-a', disabled: false },
    { title: '계좌 B', value: 'account-b', disabled: false },
    { title: '계좌 C', value: 'account-c', disabled: false },
  ]
})

function handleAddSource() {
  if (!selectedSource.value) return

  // Check if already exists
  if (trendStore.comparisonSources.some(s => s.id === selectedSource.value)) {
    // Would show toast here
    console.warn('Source already exists')
    return
  }

  // Add source
  const sourceItem = availableSources.value.find(s => s.value === selectedSource.value)
  if (sourceItem) {
    trendStore.addComparisonSource({
      id: sourceItem.value,
      name: sourceItem.title,
      type: 'account',
    })
    selectedSource.value = null
  }
}
</script>
