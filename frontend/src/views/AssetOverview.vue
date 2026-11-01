<template>
  <v-container fluid class="pa-6" style="max-width: 1200px;">
    <div class="d-flex justify-space-between align-center mb-6">
      <div class="text-h4 font-weight-bold">통합 자산</div>
      <v-btn color="primary" variant="flat" size="small" :loading="loading" @click="refresh">
        <v-icon start>mdi-refresh</v-icon>
        새로고침
      </v-btn>
    </div>

    <v-alert
      v-if="!assetsStore.connected"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-4"
    >
      브라우저 폴더가 연결되지 않아 서버의 Obsidian 자산 폴더 데이터를 표시합니다.
      로컬 편집·GitHub 동기화는 <router-link to="/onboarding">설정</router-link>에서 폴더를 연결하세요.
    </v-alert>

    <v-skeleton-loader v-if="loading && !snapshot" type="card" />

    <template v-else-if="snapshot">
      <SyncBar v-if="assetsStore.connected" repo="me/assets" branch="main" />
      <AssetSummaryCards
        :total-assets="snapshot.totalAssets"
        :total-liabilities="snapshot.totalLiabilities"
        :net-worth="snapshot.netWorth"
      />
      <v-row dense class="mb-6">
        <v-col cols="12" md="6">
          <AssetDonutChart :data="byType" />
        </v-col>
        <v-col cols="12" md="6">
          <AssetTreemapChart :data="byType" />
        </v-col>
      </v-row>
      <NetWorthTrendChart />
      <AssetHistoryChart class="mb-6" :history="history" />

      <v-alert
        v-if="assetApiStore.mutationWarning"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-2"
      >
        <div class="d-flex align-center justify-space-between flex-wrap" style="gap: 8px">
          <span>{{ assetApiStore.mutationWarning }}</span>
          <v-btn
            size="small"
            color="warning"
            variant="tonal"
            :loading="assetApiStore.mutating"
            @click="assetApiStore.syncVault()"
          >
            옵시디언 재동기화
          </v-btn>
        </div>
      </v-alert>

      <div class="text-h6 font-weight-bold mb-2">상세 내역 (화면 편집 가능)</div>
      <AssetDetailTable
        :groups="detailGroups"
        :saving="assetApiStore.mutating"
        :disabled="assetApiStore.mutating"
        @save="onSaveRow"
        @delete="onDeleteRow"
      />
    </template>

    <v-alert v-if="error" type="error" variant="tonal" class="mt-4">
      데이터를 불러오지 못했어요. {{ error }}
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAssetsStore } from '@/stores/assetsStore'
import { useAssetStore } from '@/stores/asset'
import { fetchAssetHistory, type AssetHistoryEntry } from '@/api/asset'
import { AssetType, type Asset } from '@/domain/Asset'
import { LiabilityType, type Liability } from '@/domain/Liability'
import { buildSnapshot, type AssetSnapshot } from '@/domain/AssetSnapshot'
import AssetSummaryCards from '@/components/asset/AssetSummaryCards.vue'
import AssetDonutChart from '@/components/asset/AssetDonutChart.vue'
import AssetTreemapChart from '@/components/asset/AssetTreemapChart.vue'
import NetWorthTrendChart from '@/components/asset/NetWorthTrendChart.vue'
import AssetHistoryChart from '@/components/asset/AssetHistoryChart.vue'
import AssetDetailTable from '@/components/asset/AssetDetailTable.vue'
import type { DetailGroup } from '@/components/asset/AssetDetailTable.vue'
import type { AssetRowFormValue } from '@/components/asset/AssetRowDialog.vue'
import SyncBar from '@/components/SyncBar.vue'

const assetsStore = useAssetsStore()
const assetApiStore = useAssetStore()

const TYPE_LABELS: Record<AssetType, string> = {
  [AssetType.Cash]: '현금/예금',
  [AssetType.Stock]: '주식/펀드',
  [AssetType.RealEstate]: '부동산',
  [AssetType.Bond]: '채권',
  [AssetType.Crypto]: '암호화폐',
  [AssetType.Insurance]: '보험/연금',
  [AssetType.Other]: '기타',
}

/** 폴더 연결 시 폴더 스냅샷, 미연결 시 서버 API(동일 Obsidian 폴더를 서버가 읽음) 스냅샷 */
const snapshot = computed<AssetSnapshot | null>(() => {
  if (assetsStore.snapshot) return assetsStore.snapshot
  const api = assetApiStore.snapshot
  if (!api) return null
  const assets: Asset[] = api.assets.map((a) => ({ ...a, type: a.type as AssetType }))
  const liabilities: Liability[] = api.liabilities.map((l) => ({
    ...l,
    type: l.type as unknown as LiabilityType,
    interestRate: (l as { interestRate?: number }).interestRate ?? l.interest_rate,
  }))
  return buildSnapshot(assets, liabilities, api.warnings ?? [])
})

const loading = computed(() => assetsStore.loading || assetApiStore.loading)
const error = computed(() => assetsStore.error || assetApiStore.error)

// Aggregate assets by type for the donut/treemap charts.
const byType = computed(() => {
  const groups = new Map<AssetType, { total: number; count: number }>()
  for (const a of snapshot.value?.assets ?? []) {
    const g = groups.get(a.type) ?? { total: 0, count: 0 }
    g.total += a.value
    g.count += 1
    groups.set(a.type, g)
  }
  return Array.from(groups.entries()).map(([type, g]) => ({
    type: type,
    label: TYPE_LABELS[type] ?? type,
    total: g.total,
    count: g.count,
  }))
})

async function refresh(): Promise<void> {
  if (assetsStore.connected) {
    await assetsStore.load()
    return
  }
  await assetApiStore.fetchAssets()
}

// --- 상세 내역 (화면 편집) — 쓰기는 항상 백엔드 API(서버의 옵시디언 볼트 → git) 경로 ---

/** AssetType → 백엔드 자산 파일 키 (투자/자산/{key}.md) */
const ASSET_FILE_KEYS: Partial<Record<AssetType, string>> = {
  [AssetType.Cash]: '현금예금',
  [AssetType.Stock]: '주식펀드',
  [AssetType.RealEstate]: '부동산',
  [AssetType.Bond]: '채권',
  [AssetType.Crypto]: '암호화폐',
  [AssetType.Insurance]: '보험연금',
  [AssetType.Other]: '기타자산',
}

/** LiabilityType → 백엔드 부채 파일 키 (투자/자산/부채/{key}.md) */
const LIABILITY_FILE_KEYS: Partial<Record<LiabilityType, string>> = {
  [LiabilityType.Mortgage]: '주택담보',
  [LiabilityType.CreditLoan]: '신용대출',
  [LiabilityType.CarLoan]: '자동차할부',
  [LiabilityType.CreditCard]: '신용카드',
  [LiabilityType.StudentLoan]: '학자금대출',
  [LiabilityType.Other]: '기타부채',
}

const LIABILITY_LABELS: Partial<Record<LiabilityType, string>> = {
  [LiabilityType.Mortgage]: '주택담보대출',
  [LiabilityType.CreditLoan]: '신용대출',
  [LiabilityType.CarLoan]: '자동차할부',
  [LiabilityType.CreditCard]: '신용카드',
  [LiabilityType.StudentLoan]: '학자금대출',
  [LiabilityType.Other]: '기타부채',
}

const detailGroups = computed<DetailGroup[]>(() => {
  const snap = snapshot.value
  if (!snap) return []
  const groups = new Map<string, DetailGroup>()
  for (const a of snap.assets) {
    const fileKey = ASSET_FILE_KEYS[a.type]
    if (!fileKey) continue
    const g = groups.get(fileKey) ?? { fileKey, label: TYPE_LABELS[a.type] ?? a.type, rows: [] }
    g.rows.push({ name: a.name, institution: a.institution, value: a.value, note: a.description })
    groups.set(fileKey, g)
  }
  for (const l of snap.liabilities) {
    const fileKey = LIABILITY_FILE_KEYS[l.type]
    if (!fileKey) continue
    const g = groups.get(fileKey) ?? { fileKey, label: LIABILITY_LABELS[l.type] ?? fileKey, isLiability: true, rows: [] }
    g.rows.push({
      name: l.name,
      institution: l.institution,
      value: l.value,
      note: l.description,
      interestRate: l.interestRate != null ? String(l.interestRate) : null,
    })
    groups.set(fileKey, g)
  }
  return [...groups.values()]
})

const history = ref<AssetHistoryEntry[]>([])

async function loadHistory(): Promise<void> {
  try {
    history.value = await fetchAssetHistory()
  } catch {
    // 이력 조회 실패는 치명적이지 않음 — 차트가 비어 있는 상태로 유지됨
  }
}

async function onSaveRow(fileKey: string, row: AssetRowFormValue): Promise<void> {
  try {
    await assetApiStore.upsertRows(fileKey, [{
      name: row.name,
      value: row.value,
      institution: row.institution || '-',
      note: row.note,
      interestRate: row.interestRate,
    }])
  } catch {
    return // store가 error 설정 — 상단 alert에 표시됨
  }
  if (assetsStore.connected) await assetsStore.load()
  await loadHistory()
}

async function onDeleteRow(fileKey: string, name: string): Promise<void> {
  try {
    await assetApiStore.removeRow(fileKey, name)
  } catch {
    return
  }
  if (assetsStore.connected) await assetsStore.load()
  await loadHistory()
}

onMounted(() => {
  void refresh()
  void loadHistory()
})
</script>
