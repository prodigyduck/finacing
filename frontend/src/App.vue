<template>
  <v-app>
    <v-navigation-drawer permanent :width="220" color="surface" border="r">
      <div class="d-flex align-center ga-3 pa-4 mb-6">
        <v-avatar size="36" color="primary" rounded="lg">
          <span class="text-white font-weight-bold text-body-1">W</span>
        </v-avatar>
        <span class="text-h6 font-weight-bold">Financing</span>
      </div>
      <v-list density="compact" nav>
        <v-list-item to="/" prepend-icon="mdi-home-outline" title="홈" exact />
        <v-list-item to="/dashboard" prepend-icon="mdi-chart-line" title="Dashboard" exact />
        <v-list-item to="/assets" prepend-icon="mdi-wallet-outline" title="통합 자산" exact />
        <v-list-item to="/raw-data" prepend-icon="mdi-table-edit" title="Raw Data" exact />
        <v-list-item to="/onboarding" prepend-icon="mdi-account-cog" title="설정" exact />
      </v-list>
    </v-navigation-drawer>

    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>
