<template>
  <v-dialog :model-value="open" max-width="480" @update:model-value="emit('close')" persistent>
    <v-card>
      <v-card-title class="text-h6">
        {{ isEdit ? '행 수정' : '행 추가' }} — {{ groupLabel }}
      </v-card-title>
      <v-card-text>
        <v-text-field v-model="form.name" label="이름" required density="compact" />
        <v-text-field v-model="form.institution" label="기관" placeholder="-" density="compact" />
        <v-text-field
          v-model="valueText"
          label="가치(원)"
          type="number"
          density="compact"
          :hint="valueHint"
          persistent-hint
        />
        <v-text-field v-if="isLiability" v-model="form.interestRate" label="이자율(%)" placeholder="예: 3.2" density="compact" />
        <v-text-field v-model="form.note" label="비고" density="compact" />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="emit('close')">취소</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" :disabled="!isValid" @click="save">
          저장
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

export interface AssetRowFormValue {
  name: string
  institution: string
  value: number
  note: string
  interestRate?: string
}

const props = defineProps<{
  open: boolean
  groupLabel: string
  isLiability?: boolean
  /** 수정 대상 행 (없으면 추가 모드) */
  row?: { name: string; institution?: string | null; value: number; note?: string | null; interestRate?: string | null } | null
  saving?: boolean
}>()

const emit = defineEmits<{ (e: 'close'): void; (e: 'save', value: AssetRowFormValue): void }>()

const isEdit = computed(() => !!props.row)

const form = reactive({ name: '', institution: '-', note: '', interestRate: '' })
const valueText = ref('')

watch(
  () => props.open,
  (open) => {
    if (!open) return
    form.name = props.row?.name ?? ''
    form.institution = props.row?.institution ?? '-'
    form.note = props.row?.note ?? ''
    form.interestRate = props.row?.interestRate ?? ''
    valueText.value = String(props.row?.value ?? '')
  },
)

const isValid = computed(() => form.name.trim() !== '' && Number(valueText.value) >= 0 && valueText.value !== '')

const valueHint = computed(() => {
  const num = Number(valueText.value)
  if (!valueText.value || !Number.isFinite(num) || num <= 0) {
    return '숫자만 입력 (예: 200000000 = 2억원)'
  }
  const eok = Math.floor(num / 100_000_000)
  const man = Math.round((num % 100_000_000) / 10_000)
  if (eok > 0 && man > 0) return `= ${eok}억 ${man.toLocaleString('ko-KR')}만원`
  if (eok > 0) return `= ${eok}억원`
  if (man > 0) return `= ${man.toLocaleString('ko-KR')}만원`
  return `= ${num.toLocaleString('ko-KR')}원`
})

function save() {
  emit('save', {
    name: form.name.trim(),
    institution: form.institution.trim() || '-',
    value: Math.round(Number(valueText.value)),
    note: form.note.trim(),
    interestRate: props.isLiability ? form.interestRate.trim() : undefined,
  })
}
</script>
