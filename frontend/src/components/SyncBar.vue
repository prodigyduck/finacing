<template>
  <div class="d-flex align-center ga-2 mb-4">
    <v-btn variant="outlined" size="small" :loading="assetsStore.syncing" :disabled="!canSync" @click="onPush">
      <v-icon start>mdi-cloud-upload</v-icon>
      백업
    </v-btn>
    <v-btn variant="outlined" size="small" :loading="assetsStore.syncing" :disabled="!canSync" @click="onPull">
      <v-icon start>mdi-cloud-download</v-icon>
      불러오기
    </v-btn>
    <v-spacer />
    <span v-if="lastSync" class="text-caption text-medium-emphasis">동기화됨</span>
    <span v-else-if="assetsStore.error" class="text-caption text-error">{{ assetsStore.error }}</span>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAssetsStore } from '@/stores/assetsStore'

const props = defineProps<{ repo: string; branch: string }>()
const assetsStore = useAssetsStore()
const lastSync = ref(false)

const canSync = computed(() => assetsStore.syncAdapter !== null && assetsStore.connected)

async function onPush() {
  await assetsStore.push(props.repo, props.branch)
  lastSync.value = !assetsStore.error
}
async function onPull() {
  await assetsStore.pull(props.repo, props.branch)
  lastSync.value = !assetsStore.error
}
</script>
