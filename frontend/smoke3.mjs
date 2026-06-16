import { chromium } from 'playwright'

// We can't import TS directly in node ESM; build a tiny content map instead.
const CASH = `# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
| 주거래 예금 | 국민은행 | 30000000 | 생활비 |
`
const STOCK = `# 주식/펀드

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 키움 계좌 | 키움증권 | 200000000 | ETF |
`
const MORTGAGE = `# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 아파트 대출 | 국민은행 | 300000000 | 3.5 | 30년 |
`

const FILES = new Map([
  ['자산/현금예금.md', CASH],
  ['자산/주식펀드.md', STOCK],
  ['자산/부채/주택담보.md', MORTGAGE],
])

const BASE = 'http://localhost:5180'
const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
const page = await (await browser.newContext()).newPage()
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('pageerror', (e) => pageErrors.push(e.message))

// 1) Land somewhere first so the app + pinia store initialize.
await page.goto(BASE + '/onboarding', { waitUntil: 'networkidle' })
await page.waitForTimeout(500)

// 2) Inject the memory folder + load BEFORE navigating to /assets.
const injection = await page.evaluate(async (filesObj) => {
  const hook = window.__FINANCING_DEBUG__
  if (!hook) return { ok: false, reason: 'no debug hook' }
  const store = hook.useAssetsStore()
  const map = new Map(Object.entries(filesObj))
  store.connectFolder({
    async readFile(p) { return map.get(p) },
    async writeFile() {},
    async exists(p) { return map.has(p) },
  })
  await store.load()
  return { ok: true, connected: store.connected, totalAssets: store.snapshot?.totalAssets }
}, Object.fromEntries(FILES))

// 3) Now navigate to /assets — connected is true, so onMounted loads + renders charts.
await page.goto(BASE + '/assets', { waitUntil: 'networkidle' })
await page.waitForTimeout(2000) // let ECharts render

const totalAssetsText = await page.getByText('총자산').first().textContent().catch(() => null)
const netWorthText = await page.getByText('순자산').first().textContent().catch(() => null)
const donutCanvas = await page.locator('canvas').count()
const url = page.url()

await page.screenshot({ path: '/tmp/financing-assets-loaded.png', fullPage: true })
await browser.close()

console.log(JSON.stringify({
  injection,
  url,
  totalAssetsText,
  netWorthText,
  donutCanvasCount: donutCanvas,
  consoleErrors,
  pageErrors,
}, null, 2))
