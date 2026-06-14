<template>
  <v-row dense>
    <v-col
      v-for="source in sources"
      :key="source.id"
      cols="12"
      sm="6"
    >
      <v-card variant="flat" class="pa-2 mb-2">
        <v-card-title class="text-subtitle-2 font-weight-medium px-2 pt-2">
          {{ source.name }}
        </v-card-title>
        <PortfolioChart
          :data="getSourceData(source)"
          :projections="getSourceProjections(source)"
          :title="source.name"
        />
      </v-card>
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useHistoryStore } from '@/stores'
import PortfolioChart from './PortfolioChart.vue'
import type { ComparisonSource } from '@/stores/trend'

interface Props {
  sources: ComparisonSource[]
}

const props = defineProps<Props>()

const historyStore = useHistoryStore()

// Helper function to aggregate data by period
function aggregateByPeriod(records: Array<{ date: string; amount: number }>, period: string) {
  // This is a simplified version - would use the actual aggregation logic from Dashboard
  return records.map(r => ({ date: r.date, value: r.amount }))
}

function getSourceData(source: ComparisonSource) {
  if (source.type === 'portfolio') {
    // Return portfolio data
    const records = historyStore.history?.records || []
    return aggregateByPeriod(records, 'daily')
  } else {
    // Return account-specific data
    const accountHistory = historyStore.history?.account_history || []
    const records = accountHistory
      .filter(h => h.account_id === source.id)
      .map(h => ({ date: h.date, value: h.amount }))
    return aggregateByPeriod(records, 'daily')
  }
}

function getSourceProjections(source: ComparisonSource) {
  if (source.type === 'portfolio') {
    return historyStore.history?.projections || []
  }
  // Account-specific projections would go here
  return []
}
</script>
