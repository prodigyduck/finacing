import { chromium } from 'playwright'

const BASE = 'http://localhost:5180'
const consoleErrors = []
const pageErrors = []
const results = []

const browser = await chromium.launch()
const context = await browser.newContext()
const page = await context.newPage()

page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text())
})
page.on('pageerror', (err) => pageErrors.push(err.message))

async function visit(path, label, selectorToCheck) {
  const url = BASE + path
  const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 })
  const status = resp ? resp.status() : 'no-response'
  // Wait a tick for Vue mount + async data
  await page.waitForTimeout(800)
  const title = await page.title()
  const bodyText = (await page.textContent('body')) || ''
  const bodyLen = bodyText.trim().length
  let selectorFound = false
  if (selectorToCheck) {
    selectorFound = await page.locator(selectorToCheck).first().count().then((c) => c > 0).catch(() => false)
  }
  results.push({ path, label, status, title, bodyLen, selectorFound })
  await page.screenshot({ path: `/tmp/financing-${label}.png`, fullPage: true })
}

await visit('/', 'landing', 'text=시작하기')
await visit('/onboarding', 'onboarding', 'text=자산 폴더 연결')
await visit('/assets', 'assets', 'text=통합 자산')

await browser.close()

console.log(JSON.stringify({ results, consoleErrors, pageErrors }, null, 2))
