<template>
  <v-row dense class="mb-6">
    <v-col cols="12" sm="4">
      <v-card rounded="lg" variant="flat" class="pa-5">
        <div class="text-overline text-medium-emphasis mb-1">총자산</div>
        <div class="text-h4 font-weight-bold">{{ formatAmount(totalAssets) }}</div>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card rounded="lg" variant="flat" class="pa-5">
        <div class="text-overline text-medium-emphasis mb-1">총부채</div>
        <div class="text-h4 font-weight-bold text-error">{{ formatAmount(totalLiabilities) }}</div>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card rounded="lg" variant="flat" class="pa-5">
        <div class="text-overline text-medium-emphasis mb-1">순자산</div>
        <div class="text-h4 font-weight-bold text-primary">{{ formatAmount(netWorth) }}</div>
      </v-card>
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
interface Props {
  totalAssets: number
  totalLiabilities: number
  netWorth: number
}
defineProps<Props>()

function formatAmount(value: number): string {
  const eok = value / 100000000
  return `${eok.toFixed(2)}억`
}
</script>
