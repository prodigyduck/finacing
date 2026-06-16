import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { pinia } from './stores'
import { vuetify } from './plugins/vuetify'
import { useAssetsStore } from './stores/assetsStore'
import '@/assets/toss.css'

const app = createApp(App)

app.use(router)
app.use(pinia)
app.use(vuetify)

app.mount('#app')

// TEMP debug hook for automated verification (smoke3.mjs). Remove after testing.
;(window as unknown as { __FINANCING_DEBUG__?: unknown }).__FINANCING_DEBUG__ = { useAssetsStore }

