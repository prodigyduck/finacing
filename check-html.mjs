import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(3000);

    // Check if data section exists (v-if condition)
    const hasDataSection = await page.locator('text=/Portfolio 추이/').count();
    console.log('Has data section:', hasDataSection > 0);

    // Get the actual HTML after #app
    const appHTML = await page.evaluate(() => {
      const app = document.querySelector('#app');
      return app?.innerHTML?.substring(0, 500);
    });
    console.log('\n=== First 500 chars of #app ===');
    console.log(appHTML);

    // Check specifically for v-btn elements (should be in TrendFilter)
    const btnCount = await page.locator('v-btn').count();
    console.log('\nTotal v-btn elements:', btnCount);

    // Look for "3M" button
    const button3m = await page.locator('text=3M').count();
    console.log('"3M" buttons found:', button3m);

  } finally {
    await browser.close();
  }
})();
