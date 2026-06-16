import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('1. Loading http://localhost:5180/dashboard...');
    await page.goto('http://localhost:5180/dashboard');
    await page.waitForTimeout(5000);

    console.log('2. Checking for metrics...');
    const metricsVisible = await page.locator('text=/Latest Value/').isVisible({ timeout: 5000 });
    console.log('Metrics visible:', metricsVisible);

    if (metricsVisible) {
      console.log('✓ App is working!');

      // Check for time period selector (old UI)
      const oldUI = await page.locator('text=일간').count();
      console.log('Old UI selector found:', oldUI > 0);

      await page.screenshot({ path: 'screenshot-dashboard.png', fullPage: true });
      console.log('📸 Screenshot: screenshot-dashboard.png');
    } else {
      console.log('❌ Metrics not visible - checking empty state...');
      const emptyState = await page.locator('text=/데이터가 없습니다/').isVisible();
      console.log('Empty state visible:', emptyState);

      await page.screenshot({ path: 'screenshot-no-data.png', fullPage: true });
      console.log('📸 Screenshot: screenshot-no-data.png');
    }

  } finally {
    await browser.close();
  }
})();
