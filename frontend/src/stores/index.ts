import { createPinia } from 'pinia'

export const pinia = createPinia()

export { useHistoryStore } from './history'
export { useRawDataStore } from './rawData'
export { useTrendStore } from './trend'
export type { ComparisonSource } from './trend'
export { useAssetStore } from './asset'
