<template>
  <v-card rounded="lg" variant="flat" class="pa-4">
    <div class="d-flex align-center flex-wrap mb-2">
      <div class="text-subtitle-1 font-weight-bold mr-4">자산 변동 이력 (자동 기록)</div>
      <v-btn-toggle v-model="mode" mandatory density="compact">
        <v-btn value="summary" size="small">총자산·순자산</v-btn>
        <v-btn value="byType" size="small">유형별</v-btn>
      </v-btn-toggle>
    </div>
    <div
      v-if="history.length === 0"
      class="d-flex align-center justify-center text-medium-emphasis"
      style="height: 300px;"
    >
      <div class="text-center">
        <v-icon size="48" color="text-disabled">mdi-chart-timeline-variant</v-icon>
        <div class="text-body-2 mt-2">아직 기록된 이력이 없습니다. 화면에서 자산을 편집하면 자동으로 쌓입니다.</div>
      </div>
    </div>
    <div v-show="history.length > 0" ref="chartRef" style="width: 100%; height: 300px;"></div>
  </v-card>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import type { AssetHistoryEntry } from '@/api/asset'
import { buildHistoryOption, type HistoryMode } from './historyChartOption'

const props = defineProps<{ history: AssetHistoryEntry[] }>()

const mode = ref<HistoryMode>('summary')
const chartRef = ref<HTMLDivElement>()
let chart: echarts.ECharts | null = null

function handleResize() { chart?.resize() }

function render() {
  if (!chartRef.value || props.history.length === 0) return
  if (!chart) chart = echarts.init(chartRef.value)
  chart.setOption(buildHistoryOption(props.history, mode.value), true)
}

onMounted(() => { render(); window.addEventListener('resize', handleResize) })
onUnmounted(() => { window.removeEventListener('resize', handleResize); chart?.dispose(); chart = null })
watch(() => [props.history, mode.value], render, { deep: true })
</script>
