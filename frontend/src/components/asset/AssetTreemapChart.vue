<template>
  <v-card rounded="lg" variant="flat" class="pa-4">
    <div class="text-subtitle-1 font-weight-bold mb-2">자산 분포</div>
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

function fmt(value: number): string {
  const eok = Math.floor(value / 100_000_000)
  const man = Math.round((value % 100_000_000) / 10_000)
  if (eok > 0 && man > 0) return `${eok}억 ${man.toLocaleString('ko-KR')}만원`
  if (eok > 0) return `${eok}억원`
  return `${man.toLocaleString('ko-KR')}만원`
}

function render() {
  if (!chartRef.value) return
  if (!chart) chart = echarts.init(chartRef.value)
  chart.setOption({
    tooltip: {
      formatter: (p: { name: string; value: number }) => `${p.name}: ${fmt(Number(p.value))}`,
    },
    series: [{
      type: 'treemap', roam: false, nodeClick: false,
      label: {
        show: true,
        formatter: (p: { name: string; value: number }) => `${p.name}\n${fmt(Number(p.value))}`,
      },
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
