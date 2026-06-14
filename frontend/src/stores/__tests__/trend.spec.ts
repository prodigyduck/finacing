import { setActivePinia, createPinia } from 'pinia'
import { useTrendStore } from '../trend'
import { describe, it, expect, beforeEach } from 'vitest'

describe('TrendStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  describe('initial state', () => {
    it('has default period "3M"', () => {
      const store = useTrendStore()
      expect(store.period).toBe('3M')
    })

    it('has default chartType "line"', () => {
      const store = useTrendStore()
      expect(store.chartType).toBe('line')
    })

    it('has default mainSource "portfolio"', () => {
      const store = useTrendStore()
      expect(store.mainSource).toBe('portfolio')
    })

    it('has empty comparisonSources', () => {
      const store = useTrendStore()
      expect(store.comparisonSources).toEqual([])
    })

    it('has isComparisonMode false', () => {
      const store = useTrendStore()
      expect(store.isComparisonMode).toBe(false)
    })
  })

  describe('addComparisonSource', () => {
    it('adds a source to comparisonSources', () => {
      const store = useTrendStore()
      const source = { id: 'test-1', name: 'Test Account', type: 'account' as const }

      store.addComparisonSource(source)

      expect(store.comparisonSources).toEqual([source])
    })

    it('adds multiple sources', () => {
      const store = useTrendStore()
      const source1 = { id: 'test-1', name: 'Account 1', type: 'account' as const }
      const source2 = { id: 'test-2', name: 'Account 2', type: 'account' as const }

      store.addComparisonSource(source1)
      store.addComparisonSource(source2)

      expect(store.comparisonSources).toEqual([source1, source2])
    })

    it('prevents duplicate sources by id', () => {
      const store = useTrendStore()
      const source = { id: 'test-1', name: 'Test Account', type: 'account' as const }

      store.addComparisonSource(source)
      store.addComparisonSource(source)

      expect(store.comparisonSources).toHaveLength(1)
    })

    it('limits to 8 sources maximum', () => {
      const store = useTrendStore()

      for (let i = 0; i < 10; i++) {
        store.addComparisonSource({
          id: `test-${i}`,
          name: `Account ${i}`,
          type: 'account' as const
        })
      }

      expect(store.comparisonSources).toHaveLength(8)
    })

    it('includes first 8 sources when limit exceeded', () => {
      const store = useTrendStore()

      for (let i = 0; i < 10; i++) {
        store.addComparisonSource({
          id: `test-${i}`,
          name: `Account ${i}`,
          type: 'account' as const
        })
      }

      expect(store.comparisonSources[0].id).toBe('test-0')
      expect(store.comparisonSources[7].id).toBe('test-7')
    })
  })

  describe('removeComparisonSource', () => {
    it('removes source by id', () => {
      const store = useTrendStore()
      const source1 = { id: 'test-1', name: 'Account 1', type: 'account' as const }
      const source2 = { id: 'test-2', name: 'Account 2', type: 'account' as const }

      store.addComparisonSource(source1)
      store.addComparisonSource(source2)
      store.removeComparisonSource('test-1')

      expect(store.comparisonSources).toEqual([source2])
    })

    it('handles removing non-existent source', () => {
      const store = useTrendStore()
      const source = { id: 'test-1', name: 'Account 1', type: 'account' as const }

      store.addComparisonSource(source)
      store.removeComparisonSource('non-existent')

      expect(store.comparisonSources).toEqual([source])
    })

    it('handles removing from empty list', () => {
      const store = useTrendStore()

      expect(() => store.removeComparisonSource('test-1')).not.toThrow()
      expect(store.comparisonSources).toEqual([])
    })
  })

  describe('openComparison', () => {
    it('sets isComparisonMode to true', () => {
      const store = useTrendStore()

      store.openComparison()

      expect(store.isComparisonMode).toBe(true)
    })
  })

  describe('closeComparison', () => {
    it('sets isComparisonMode to false', () => {
      const store = useTrendStore()
      store.openComparison()

      store.closeComparison()

      expect(store.isComparisonMode).toBe(false)
    })
  })

  describe('period setter', () => {
    it('updates period value', () => {
      const store = useTrendStore()

      store.period = '6M'

      expect(store.period).toBe('6M')
    })
  })

  describe('chartType setter', () => {
    it('updates chartType value', () => {
      const store = useTrendStore()

      store.chartType = 'area'

      expect(store.chartType).toBe('area')
    })
  })
})
