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

      <!-- Native: File System Access API (Chrome/Edge) -->
      <template v-if="mode === 'native'">
        <v-btn color="primary" variant="flat" :disabled="assetsStore.connected" @click="connectNative">
          <v-icon start>mdi-folder-open</v-icon>
          폴더 선택
        </v-btn>
      </template>

      <!-- Fallback: directory upload (Firefox/Safari) -->
      <template v-else>
        <v-alert type="info" variant="tonal" density="compact" class="mb-3">
          이 브라우저는 직접 폴더 접근을 지원하지 않습니다. 폴더를 업로드하세요. (편집 시 파일이 다운로드됩니다.)
        </v-alert>
        <input
          ref="fileInput" type="file" webkitdirectory directory multiple
          style="display:none" @change="onUpload"
        />
        <v-btn color="primary" variant="flat" :disabled="assetsStore.connected" @click="triggerUpload">
          <v-icon start>mdi-upload</v-icon>
          폴더 업로드
        </v-btn>
      </template>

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
import { connectNativeFolder, detectFileMode } from '@/infra/createFileAdapter'
import { UploadDownloadFileAdapter, filesFromInput } from '@/infra/UploadDownloadFileAdapter'
import { GitHubSyncAdapter } from '@/infra/github/GitHubSyncAdapter'
import { saveToken } from '@/infra/github/tokenStore'

const assetsStore = useAssetsStore()
const token = ref('')
const syncConnected = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const mode = computed(() => detectFileMode())

async function connectNative() {
  const adapter = await connectNativeFolder()
  await assetsStore.connectFolder(adapter)
}

function triggerUpload() {
  fileInput.value?.click()
}

async function onUpload(e: Event) {
  const input = e.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return
  const files = await filesFromInput(input.files)
  const adapter = new UploadDownloadFileAdapter()
  adapter.setFiles(files)
  await assetsStore.connectFolder(adapter)
}

async function doSaveToken() {
  if (!token.value) return
  saveToken(token.value)
  const sync = new GitHubSyncAdapter()
  await sync.authenticate(token.value)
  assetsStore.attachSync(sync)
  syncConnected.value = true
}
</script>
