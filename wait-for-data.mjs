import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('1. Navigate to dashboard...');
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(2000);

    // Wait for data to load (check for metrics cards)
    console.log('2. Waiting for data to load...');
    try {
      await page.waitForSelector('text=/Latest Value/', { timeout: 10000 });
      console.log('✓ Data loaded!');
    } catch {
      console.log('⚠️ Data not loading automatically');
      // Try clicking Refresh
      await page.click('text=Refresh');
      await page.waitForTimeout(3000);
    }

    // Check again after data loads
    const hasDataSection = await page.locator('text=/Portfolio 추이/').count();
    console.log('Has data section after load:', hasDataSection > 0);

    if (hasDataSection > 0) {
      // Now check for TrendFilter
      const filterText = await page.locator('text=/비교할 데이터 추가/').count();
      console.log('TrendFilter text found:', filterText);

      const button3m = await page.locator('text=3M').count();
      console.log('"3M" buttons found:', button3m);

      await page.screenshot({ path: 'screenshot-with-data.png', fullPage: true });
      console.log('📸 Screenshot saved: screenshot-with-data.png');
    }

  } finally {
    await browser.close();
  }
})();
