<template>
  <v-container fluid class="pa-6" style="max-width: 720px;">
    <div class="text-h4 font-weight-bold mb-2">시작하기</div>
    <div class="text-body-2 text-medium-emphasis mb-8">
      자산 데이터는 회원가입 없이 회원님의 기기에 저장됩니다.
    </div>

    <!-- Step 1: folder -->
    <v-card rounded="lg" variant="flat" class="pa-6 mb-4">
      <div class="text-subtitle-1 font-weight-bold mb-1">1. 자산 폴더 연결</div>
      <div class="text-body-2 text-medium-emphasis mb-4">
        자산/부채 마크다운 파일이 있는 폴더를 선택하세요.
      </div>
      <v-alert v-if="!supported" type="warning" variant="tonal" density="compact" class="mb-3">
        이 브라우저는 폴더 접근을 지원하지 않습니다 (Chrome/Edge 권장).
      </v-alert>
      <v-btn color="primary" variant="flat" :disabled="!supported || assetsStore.connected" @click="connectFolder">
        <v-icon start>mdi-folder-open</v-icon>
        폴더 선택
      </v-btn>
      <v-chip v-if="assetsStore.connected" color="success" size="small" class="ml-3">연결됨</v-chip>
    </v-card>

    <!-- Step 2: GitHub sync (optional) -->
    <v-card rounded="lg" variant="flat" class="pa-6 mb-4">
      <div class="text-subtitle-1 font-weight-bold mb-1">2. GitHub 동기화 (선택)</div>
      <div class="text-body-2 text-medium-emphasis mb-4">
        Personal Access Token으로 다른 기기와 동기화합니다. 토큰은 이 기기에만 저장됩니다.
      </div>
      <v-text-field
        v-model="token" label="GitHub PAT" type="password" density="compact"
        :disabled="!assetsStore.connected" hide-details class="mb-3"
      />
      <v-btn color="primary" variant="flat" :disabled="!assetsStore.connected || !token" @click="doSaveToken">
        <v-icon start>mdi-github</v-icon>
        토큰 저장
      </v-btn>
      <v-chip v-if="syncConnected" color="success" size="small" class="ml-3">동기화 준비됨</v-chip>
    </v-card>

    <!-- Step 3: finish -->
    <div class="d-flex justify-end">
      <v-btn
        color="primary" variant="flat" size="large"
        :disabled="!assetsStore.connected"
        @click="$router.push('/assets')"
      >
        시작하기
        <v-icon end>mdi-arrow-right</v-icon>
      </v-btn>
    </div>
  </v-container>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAssetsStore } from '@/stores/assetsStore'
import { LocalFileAdapter } from '@/infra/LocalFileAdapter'
import { GitHubSyncAdapter } from '@/infra/github/GitHubSyncAdapter'
import { saveToken } from '@/infra/github/tokenStore'

const assetsStore = useAssetsStore()
const token = ref('')
const syncConnected = ref(false)

const supported = computed(() => LocalFileAdapter.isSupported())

async function connectFolder() {
  const adapter = new LocalFileAdapter()
  await adapter.requestPermission()
  await assetsStore.connectFolder(adapter)
}

function doSaveToken() {
  if (!token.value) return
  saveToken(token.value)
  const sync = new GitHubSyncAdapter()
  sync.authenticate(token.value)
  assetsStore.attachSync(sync)
  syncConnected.value = true
}
</script>
