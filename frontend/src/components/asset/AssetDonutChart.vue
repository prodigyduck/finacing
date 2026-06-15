<template>
  <v-card rounded="lg" variant="flat" class="pa-4">
    <div class="text-subtitle-1 font-weight-bold mb-2">자산 구성</div>
    <div ref="chartRef" style="width: 100%; height: 300px;"></div>
  </v-card>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as echarts from 'echarts'
import type { AssetTypeSummary } from '@/api/asset'

const props = defineProps<{ data: AssetTypeSummary[] }>()
const chartRef = ref<HTMLDivElement>()
let chart: echarts.ECharts | null = null

const COLORS: Record<string, string> = {
  cash: '#00BFA5', stock: '#00BFFF', real_estate: '#7C4DFF',
  bond: '#00C853', crypto: '#FF9800', insurance: '#607D8B', other: '#B0BEC5',
}

function handleResize() { chart?.resize() }

function render() {
  if (!chartRef.value) return
  if (!chart) chart = echarts.init(chartRef.value)
  chart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {d}%' },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [{
      type: 'pie', radius: ['45%', '70%'], avoidLabelOverlap: true,
      data: props.data.map(d => ({
        name: d.label, value: d.total, itemStyle: { color: COLORS[d.type] || '#999' },
      })),
    }],
  })
}

onMounted(() => { render(); window.addEventListener('resize', handleResize) })
onUnmounted(() => { window.removeEventListener('resize', handleResize); chart?.dispose(); chart = null })
watch(() => props.data, render, { deep: true })
</script>
