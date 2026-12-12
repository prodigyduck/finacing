<template>
  <v-container fluid class="pa-6" style="max-width: 900px;">
    <div class="text-center py-10">
      <div class="text-h3 font-weight-bold mb-3">내 자산, 내 통제</div>
      <div class="text-h6 text-medium-emphasis mb-8">
        회원가입 없이, 내 데이터는 내 기기에. 무료 개인 자산 관리.
      </div>
      <div class="d-flex justify-center ga-3 flex-wrap">
        <v-btn color="primary" variant="flat" size="large" to="/assets">
          통합 자산 보기
          <v-icon end>mdi-wallet-outline</v-icon>
        </v-btn>
        <v-btn color="primary" variant="outlined" size="large" to="/dashboard">
          포트폴리오 대시보드
          <v-icon end>mdi-chart-line</v-icon>
        </v-btn>
      </div>
    </div>

    <v-row dense class="mt-6">
      <v-col cols="12" md="4">
        <v-card rounded="lg" variant="flat" class="pa-6 h-100">
          <v-icon size="36" color="primary" class="mb-3">mdi-shield-lock-outline</v-icon>
          <div class="text-subtitle-1 font-weight-bold mb-2">프라이버시</div>
          <div class="text-body-2 text-medium-emphasis">
            자산 데이터는 서버에 저장되지 않습니다. 회원님의 기기와 GitHub 저장소에만 있습니다.
          </div>
        </v-card>
      </v-col>
      <v-col cols="12" md="4">
        <v-card rounded="lg" variant="flat" class="pa-6 h-100">
          <v-icon size="36" color="primary" class="mb-3">mdi-github</v-icon>
          <div class="text-subtitle-1 font-weight-bold mb-2">GitHub 동기화</div>
          <div class="text-body-2 text-medium-emphasis">
            본인 PAT로 다른 기기와 동기화. 버전 관리와 백업까지 한 번에.
          </div>
        </v-card>
      </v-col>
      <v-col cols="12" md="4">
        <v-card rounded="lg" variant="flat" class="pa-6 h-100">
          <v-icon size="36" color="primary" class="mb-3">mdi-chart-donut</v-icon>
          <div class="text-subtitle-1 font-weight-bold mb-2">통합 현황</div>
          <div class="text-body-2 text-medium-emphasis">
            7종 자산·6종 부채를 한눈에. 도넛·트리맵으로 자산 구성을 시각화.
          </div>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
</script>
