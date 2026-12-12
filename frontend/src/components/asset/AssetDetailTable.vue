<template>
  <section aria-label="자산 상세 내역">
    <v-expansion-panels v-model="openPanels" multiple class="mb-2">
      <v-expansion-panel v-for="group in groups" :key="group.fileKey" :value="group.fileKey">
        <v-expansion-panel-title>
          <div class="d-flex align-center" style="gap: 8px">
            <span class="font-weight-medium">{{ group.label }}</span>
            <v-chip size="x-small" variant="tonal">{{ group.rows.length }}건</v-chip>
          </div>
          <template #actions>
            <span class="text-body-2 mr-2">{{ formatManwon(totalOf(group)) }}</span>
            <v-icon icon="mdi-chevron-down" />
          </template>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <!-- 기관 필터 칩 -->
          <div v-if="institutionsOf(group).length > 1" class="mb-3 d-flex flex-wrap ga-2">
            <v-chip
              v-for="inst in institutionsOf(group)"
              :key="inst"
              size="small"
              :variant="filters[group.fileKey] === inst ? 'flat' : 'tonal'"
              :color="filters[group.fileKey] === inst ? 'primary' : undefined"
              @click="filters[group.fileKey] = filters[group.fileKey] === inst ? null : inst"
            >
              {{ inst }}
            </v-chip>
          </div>

          <v-table density="compact">
            <thead>
              <tr>
                <th>이름</th>
                <th>기관</th>
                <th class="text-right">가치(원)</th>
                <th v-if="group.isLiability" class="text-right">이자율(%)</th>
                <th>비고</th>
                <th class="text-right">편집</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="inst in groupedRows(group)" :key="inst.name">
                <tr v-if="inst.rows.length > 1" class="font-weight-medium text-medium-emphasis">
                  <td :colspan="group.isLiability ? 5 : 4">{{ inst.name }} 소계</td>
                  <td class="text-right">{{ formatManwon(inst.total) }}</td>
                  <td v-if="group.isLiability" />
                </tr>
                <tr v-for="row in inst.rows" :key="row.name">
                  <td class="font-weight-medium">{{ row.name }}</td>
                  <td>{{ row.institution || '-' }}</td>
                  <td class="text-right">
                    <span class="font-weight-medium">{{ formatManwon(row.value) }}</span>
                    <span class="text-caption text-medium-emphasis ml-1">({{ row.value.toLocaleString('ko-KR') }})</span>
                  </td>
                  <td v-if="group.isLiability" class="text-right">{{ row.interestRate || '-' }}</td>
                  <td class="text-truncate" style="max-width: 260px" :title="row.note || ''">{{ row.note || '' }}</td>
                  <td class="text-right" style="white-space: nowrap">
                    <v-icon icon="mdi-pencil" size="small" class="mr-2" role="button" :aria-label="`${row.name} 수정`" @click="openEdit(group, row)" />
                    <v-icon icon="mdi-delete" size="small" role="button" :aria-label="`${row.name} 삭제`" @click="confirmDelete(group, row)" />
                  </td>
                </tr>
              </template>
              <tr v-if="groupedRows(group).length === 0">
                <td :colspan="group.isLiability ? 6 : 5" class="text-medium-emphasis">행이 없습니다 — 추가 버튼으로 등록하세요</td>
              </tr>
            </tbody>
          </v-table>

          <div class="mt-3">
            <v-btn size="small" variant="tonal" color="primary" prepend-icon="mdi-plus" :disabled="disabled" @click="openAdd(group)">
              {{ group.label }} 행 추가
            </v-btn>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <AssetRowDialog
      :open="dialog.open"
      :group-label="dialog.group?.label ?? ''"
      :is-liability="dialog.group?.isLiability ?? false"
      :row="dialog.row"
      :saving="saving"
      @close="dialog.open = false"
      @save="onSave"
    />

    <v-dialog v-model="deleteDialog.open" max-width="380">
      <v-card>
        <v-card-title class="text-h6">행 삭제</v-card-title>
        <v-card-text>
          「{{ deleteDialog.name }}」을(를) 삭제할까요?<br />
          옵시디언 파일에서 제거되고 git에 자동 커밋됩니다.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="deleteDialog.open = false">취소</v-btn>
          <v-btn color="error" variant="flat" :loading="saving" @click="onDelete">삭제</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import AssetRowDialog from './AssetRowDialog.vue'
import type { AssetRowFormValue } from './AssetRowDialog.vue'

export interface DetailRow {
  name: string
  institution?: string | null
  value: number
  note?: string | null
  interestRate?: string | null
}

export interface DetailGroup {
  fileKey: string
  label: string
  isLiability?: boolean
  rows: DetailRow[]
}

const props = defineProps<{ groups: DetailGroup[]; saving?: boolean; disabled?: boolean }>()
const emit = defineEmits<{
  (e: 'save', fileKey: string, row: AssetRowFormValue): void
  (e: 'delete', fileKey: string, name: string): void
}>()

function formatManwon(value: number): string {
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(Math.round(value))
  if (abs === 0) return '0만원'
  const eok = Math.floor(abs / 100_000_000)
  const man = Math.round((abs % 100_000_000) / 10_000)
  if (eok > 0 && man > 0) return `${sign}${eok}억 ${man.toLocaleString('ko-KR')}만원`
  if (eok > 0) return `${sign}${eok}억원`
  if (man > 0) return `${sign}${man.toLocaleString('ko-KR')}만원`
  return `${sign}${abs.toLocaleString('ko-KR')}원`
}

const openPanels = ref<string[]>([])
const filters = reactive<Record<string, string | null>>({})
watch(
  () => props.groups,
  (groups) => {
    if (openPanels.value.length === 0) {
      openPanels.value = groups.filter((g) => g.rows.length > 0).map((g) => g.fileKey)
    }
  },
  { immediate: true },
)

function totalOf(group: DetailGroup): number {
  return group.rows.reduce((sum, r) => sum + r.value, 0)
}

function institutionsOf(group: DetailGroup): string[] {
  return [...new Set(group.rows.map((r) => r.institution || '-'))]
}

/** 필터 적용 + 기관별 그룹핑 (소계 포함) */
function groupedRows(group: DetailGroup): { name: string; total: number; rows: DetailRow[] }[] {
  const filter = filters[group.fileKey]
  const rows = filter ? group.rows.filter((r) => (r.institution || '-') === filter) : group.rows
  const order = [...new Set(rows.map((r) => r.institution || '-'))]
  return order.map((name) => {
    const instRows = rows.filter((r) => (r.institution || '-') === name)
    return { name, rows: instRows, total: instRows.reduce((s, r) => s + r.value, 0) }
  })
}

const dialog = reactive<{ open: boolean; group: DetailGroup | null; row: DetailRow | null }>({
  open: false,
  group: null,
  row: null,
})
const deleteDialog = reactive<{ open: boolean; group: DetailGroup | null; name: string }>({
  open: false,
  group: null,
  name: '',
})

function openAdd(group: DetailGroup) {
  dialog.group = group
  dialog.row = null
  dialog.open = true
}

function openEdit(group: DetailGroup, row: DetailRow) {
  dialog.group = group
  dialog.row = row
  dialog.open = true
}

function onSave(value: AssetRowFormValue) {
  if (!dialog.group) return
  emit('save', dialog.group.fileKey, value)
  dialog.open = false
}

function confirmDelete(group: DetailGroup, row: DetailRow) {
  deleteDialog.group = group
  deleteDialog.name = row.name
  deleteDialog.open = true
}

function onDelete() {
  if (!deleteDialog.group) return
  emit('delete', deleteDialog.group.fileKey, deleteDialog.name)
  deleteDialog.open = false
}
</script>
