import { createRouter, createWebHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import RawData from '../views/RawData.vue'
import AssetOverview from '../views/AssetOverview.vue'
import OnboardingView from '../views/OnboardingView.vue'

const routes = [
  {
    path: '/',
    name: 'Dashboard',
    component: Dashboard,
  },
  {
    path: '/onboarding',
    name: 'Onboarding',
    component: OnboardingView,
  },
  {
    path: '/assets',
    name: 'AssetOverview',
    component: AssetOverview,
  },
  {
    path: '/raw-data',
    name: 'RawData',
    component: RawData,
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
