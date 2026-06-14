<template>
  <v-dialog
    v-model="isOpen"
    fullscreen
    :scrim="false"
    transition="fade-transition"
  >
    <v-card class="overflow-hidden">
      <!-- Header -->
      <v-toolbar color="surface" elevation="0">
        <v-btn icon @click="handleClose">
          <v-icon>mdi-arrow-left</v-icon>
        </v-btn>
        <v-toolbar-title class="text-subtitle-1 font-weight-medium">
          비교 보기
        </v-toolbar-title>
        <v-spacer />
        <v-btn icon @click="handleClose">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-toolbar>

      <!-- Grid Content -->
      <v-container fluid class="pa-4">
        <div v-if="allSources.length === 0" class="text-center py-16">
          <v-icon size="64" color="text-disabled">mdi-chart-box-outline</v-icon>
          <div class="text-h6 text-secondary mt-4">비교할 항목이 없습니다</div>
          <div class="text-body-2 text-tertiary mb-6">
            필터에서 데이터 소스를 추가해주세요
          </div>
        </div>

        <MultiChartGrid v-else :sources="allSources" />
      </v-container>

      <!-- Footer: Selected Sources Management -->
      <v-card-actions v-if="trendStore.comparisonSources.length" class="pa-4">
        <div class="d-flex flex-wrap ga-2">
          <v-chip
            v-for="source in trendStore.comparisonSources"
            :key="source.id"
            closable
            size="small"
            @click:close="handleRemoveSource(source.id)"
          >
            {{ source.name }}
          </v-chip>
        </div>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useTrendStore, type ComparisonSource } from '@/stores/trend'
import MultiChartGrid from './MultiChartGrid.vue'

const trendStore = useTrendStore()

// Computed property for two-way binding
const isOpen = computed({
  get: () => trendStore.isComparisonMode,
  set: (val) => {
    if (val) {
      trendStore.openComparison()
    } else {
      trendStore.closeComparison()
    }
  },
})

// All sources including main portfolio
const allSources = computed<ComparisonSource[]>(() => [
  { id: 'portfolio', name: '전체', type: 'portfolio' },
  ...trendStore.comparisonSources,
])

function handleClose() {
  trendStore.closeComparison()
}

function handleRemoveSource(id: string) {
  trendStore.removeComparisonSource(id)
}
</script>
