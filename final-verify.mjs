import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('1. Loading http://localhost:5180...');
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(5000);

    console.log('2. Checking for Vue errors...');
    const errors = [];
    page.on('pageerror', err => errors.push(err.toString()));
    await page.waitForTimeout(2000);

    if (errors.length > 0) {
      console.log('❌ Vue errors found:');
      errors.forEach(e => console.log('  -', e));
    } else {
      console.log('✓ No Vue errors');
    }

    console.log('3. Checking if metrics loaded...');
    const metricsVisible = await page.locator('text=/Latest Value/').isVisible({ timeout: 5000 });
    console.log('Metrics visible:', metricsVisible);

    if (metricsVisible) {
      console.log('4. Checking for TrendFilter...');
      const filterText = await page.locator('text=/비교할 데이터 추가/').count();
      console.log('TrendFilter found:', filterText > 0);

      await page.screenshot({ path: 'screenshot-working.png', fullPage: true });
      console.log('📸 Screenshot: screenshot-working.png');
    }

  } finally {
    await browser.close();
  }
})();
