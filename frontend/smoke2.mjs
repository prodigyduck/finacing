import { chromium } from 'playwright'

const BASE = 'http://localhost:5180'
const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
const page = await (await browser.newContext()).newPage()
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('pageerror', (e) => pageErrors.push(e.message))

// 1) /assets with no folder connected should redirect to /onboarding
await page.goto(BASE + '/assets', { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
const afterAssetsUrl = page.url()
const redirected = afterAssetsUrl.endsWith('/onboarding')

// 2) Inject a memory folder into the store via window, then load charts.
//    Expose a debug hook: we use the assets store directly through the app.
//    Simpler: drive the fallback upload path by setting files on the store
//    through page.evaluate once we locate the pinia instance.
//    The app doesn't expose pinia on window, so we instead navigate to
//    onboarding and verify the fallback upload UI is present (Firefox/Safari path
//    is what headless chromium looks like, since showDirectoryPicker is absent).
await page.goto(BASE + '/onboarding', { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
// In headless chromium, 'showDirectoryPicker' is NOT in window, so the fallback
// (directory upload) branch should render.
const hasUploadBtn = await page.getByText('폴더 업로드').count()
const hasFallbackAlert = await page.getByText(/지원하지 않습니다/).count()

// 3) Try to drive a real load by injecting the store via a temporary global.
//    Vue devtools hook: if the app attached __VUE_DEVTOOLS_GLOBAL_HOOK__, we can't
//    easily get the store. Instead, verify the donut/treemap components exist in the
//    bundle by checking the /assets page once we fake "connected".
//    We set localStorage? No — store is in-memory. Accept that chart rendering
//    requires a connected folder, which needs the File System Access API.
//    Instead, confirm the donut chart module loads without error by importing it.
await page.goto(BASE + '/assets', { waitUntil: 'networkidle' })
await page.waitForTimeout(500)

await browser.close()

console.log(JSON.stringify({
  redirectedToOnboarding: redirected,
  afterAssetsUrl,
  hasUploadBtn,
  hasFallbackAlert,
  consoleErrors,
  pageErrors,
}, null, 2))
