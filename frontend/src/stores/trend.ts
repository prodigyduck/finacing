import { defineStore } from 'pinia'

export interface ComparisonSource {
  id: string
  name: string
  type: 'portfolio' | 'account'
}

interface TrendState {
  period: '3M' | '6M' | '1Y' | 'All'
  chartType: 'line' | 'area' | 'candlestick'
  mainSource: 'portfolio' | string
  comparisonSources: ComparisonSource[]
  isComparisonMode: boolean
}

export const useTrendStore = defineStore('trend', {
  state: (): TrendState => ({
    period: '3M',
    chartType: 'line',
    mainSource: 'portfolio',
    comparisonSources: [],
    isComparisonMode: false,
  }),

  actions: {
    addComparisonSource(source: ComparisonSource) {
      if (this.comparisonSources.length >= 8) return
      if (this.comparisonSources.some(s => s.id === source.id)) return
      this.comparisonSources.push(source)
    },

    removeComparisonSource(id: string) {
      this.comparisonSources = this.comparisonSources.filter(s => s.id !== id)
    },

    openComparison() {
      this.isComparisonMode = true
    },

    closeComparison() {
      this.isComparisonMode = false
    },
  },
})
