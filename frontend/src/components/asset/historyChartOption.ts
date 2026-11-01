import type { EChartsOption } from 'echarts'
import type { AssetHistoryEntry } from '@/api/asset'

export type HistoryMode = 'summary' | 'byType'

export const TYPE_LABELS: Record<string, string> = {
  cash: '현금/예금',
  stock: '주식/펀드',
  real_estate: '부동산',
  bond: '채권',
  crypto: '암호화폐',
  insurance: '보험/연금',
  other: '기타',
}

const COLORS: Record<string, string> = {
  cash: '#00BFA5', stock: '#00BFFF', real_estate: '#7C4DFF',
  bond: '#00C853', crypto: '#FF9800', insurance: '#607D8B', other: '#B0BEC5',
}

function fmt(value: number): string {
  return `${Math.round(value / 1_000_000).toLocaleString('ko-KR')}만원`
}

/** 변동 이력 → echarts 옵션. summary: 총자산·순자산 라인, byType: 유형별 스택 영역 */
export function buildHistoryOption(history: AssetHistoryEntry[], mode: HistoryMode): EChartsOption {
  const base = {
    tooltip: { trigger: 'axis' as const, valueFormatter: (v: unknown) => fmt(Number(v)) },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    grid: { left: 8, right: 8, top: 16, bottom: 40, containLabel: true },
    xAxis: { type: 'category' as const, data: history.map((e) => e.date.slice(0, 10)) },
    yAxis: { type: 'value' as const, axisLabel: { formatter: (v: number) => fmt(v) } },
  }
  if (mode === 'summary') {
    return {
      ...base,
      series: [
        { name: '총자산', type: 'line', smooth: true, showSymbol: false, data: history.map((e) => e.totalAssets) },
        { name: '순자산', type: 'line', smooth: true, showSymbol: false, data: history.map((e) => e.netWorth) },
      ],
    }
  }
  const typeKeys = [...new Set(history.flatMap((e) => Object.keys(e.byType)))]
  return {
    ...base,
    series: typeKeys.map((key) => ({
      name: TYPE_LABELS[key] ?? key,
      type: 'line',
      stack: '자산',
      areaStyle: { opacity: 0.25 },
      showSymbol: false,
      itemStyle: { color: COLORS[key] ?? '#999' },
      data: history.map((e) => e.byType[key] ?? 0),
    })),
  }
}
