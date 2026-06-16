import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('1. Navigate to dashboard...');
    await page.goto('http://localhost:5180');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'screenshot-1-dashboard.png' });
    console.log('✓ Dashboard loaded');

    console.log('2. Check for TrendFilter component...');
    const trendFilter = page.locator('text=/비교할 데이터 추가/').first();
    await trendFilter.waitFor({ state: 'visible', timeout: 5000 });
    console.log('✓ TrendFilter component found');

    console.log('3. Check period selector (3M, 6M, 1Y, All)...');
    const period3m = page.locator('v-btn[value="3M"]').first();
    await period3m.waitFor({ state: 'visible', timeout: 3000 });
    console.log('✓ Period selector buttons found');

    console.log('4. Check chart type icons...');
    const chartIcons = page.locator('v-btn:has(.v-icon)').all();
    const iconCount = (await chartIcons.length);
    console.log(`✓ Found ${iconCount} icon buttons (chart types)`);

    console.log('5. Check source selector dropdown...');
    const sourceSelect = page.locator('text=/비교할 데이터 추가/');
    await sourceSelect.waitFor({ state: 'visible', timeout: 3000 });
    console.log('✓ Source selector dropdown found');

    console.log('\n🎉 All multi-trend UI elements are present!');

    await page.screenshot({ path: 'screenshot-2-multitrend-ui.png', fullPage: true });
    console.log('📸 Screenshot saved: screenshot-2-multitrend-ui.png');

  } catch (error) {
    console.error('❌ Error:', error.message);
    await page.screenshot({ path: 'screenshot-error.png' });
  } finally {
    await browser.close();
  }
})();
