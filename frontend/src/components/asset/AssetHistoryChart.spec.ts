import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import type { AssetHistoryEntry } from '@/api/asset'
import { buildHistoryOption } from './historyChartOption'

// jsdom엔 canvas가 없어 echarts init이 실패하므로 mock한다
const setOption = vi.fn()
const dispose = vi.fn()
const resize = vi.fn()
vi.mock('echarts', () => ({
  init: vi.fn(() => ({ setOption, dispose, resize })),
}))

import * as echarts from 'echarts'
import AssetHistoryChart from './AssetHistoryChart.vue'

const history: AssetHistoryEntry[] = [
  { date: '2026-11-01T12:00:00+09:00', trigger: 'initial', totalAssets: 200000000, netWorth: 150000000, byType: { stock: 150000000, cash: 50000000 } },
  { date: '2026-11-02T09:00:00+09:00', trigger: '주식펀드', totalAssets: 260000000, netWorth: 210000000, byType: { stock: 200000000, cash: 60000000 } },
]

const vuetify = createVuetify()

describe('AssetHistoryChart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
  })

  it('이력 있으면 echarts init + summary 옵션(총자산·순자산 라인, 날짜 라벨)', () => {
    const wrapper = mount(AssetHistoryChart, {
      props: { history },
      global: { plugins: [vuetify] },
    })
    expect(echarts.init).toHaveBeenCalled()
    expect(setOption).toHaveBeenCalled()

    const option = setOption.mock.calls[0][0]
    expect(option.xAxis.data).toEqual(['2026-11-01', '2026-11-02'])
    const names = option.series.map((s: { name: string }) => s.name)
    expect(names).toEqual(['총자산', '순자산'])
    expect(option.series[0].data).toEqual([200000000, 260000000])
    expect(option.series[1].data).toEqual([150000000, 210000000])
    expect(wrapper.text()).toContain('자산 변동 이력')
  })

  it('이력 없으면 플레이스홀더 안내, 차트 초기화 안 함', () => {
    const wrapper = mount(AssetHistoryChart, {
      props: { history: [] },
      global: { plugins: [vuetify] },
    })
    expect(echarts.init).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('아직 기록된 이력이 없습니다')
  })

  it('unmount 시 dispose', () => {
    const wrapper = mount(AssetHistoryChart, {
      props: { history },
      global: { plugins: [vuetify] },
    })
    wrapper.unmount()
    expect(dispose).toHaveBeenCalled()
  })
})

describe('buildHistoryOption', () => {
  it('byType 모드 — 유형별 라벨·스택 영역·누락 유형 0 채움', () => {
    const option = buildHistoryOption(history, 'byType')
    const series = option.series as { name: string; stack: string; areaStyle: unknown; data: number[] }[]
    expect(series.map((s) => s.name)).toEqual(['주식/펀드', '현금/예금'])
    expect(series.every((s) => s.stack === '자산' && s.areaStyle)).toBe(true)
    const cash = series.find((s) => s.name === '현금/예금')!
    expect(cash.data).toEqual([50000000, 60000000])
  })

  it('byType 모드 — 한쪽 엔트리에만 있는 유형도 시리즈 포함, 빈칸 0', () => {
    const partial: AssetHistoryEntry[] = [
      { date: '2026-11-01T12:00:00+09:00', trigger: 't', totalAssets: 1, netWorth: 1, byType: { cash: 1 } },
      { date: '2026-11-03T12:00:00+09:00', trigger: 't', totalAssets: 2, netWorth: 2, byType: { crypto: 2 } },
    ]
    const option = buildHistoryOption(partial, 'byType')
    const series = option.series as { name: string; data: number[] }[]
    expect(series.map((s) => s.name)).toEqual(['현금/예금', '암호화폐'])
    expect(series.find((s) => s.name === '현금/예금')!.data).toEqual([1, 0])
    expect(series.find((s) => s.name === '암호화폐')!.data).toEqual([0, 2])
  })
})
