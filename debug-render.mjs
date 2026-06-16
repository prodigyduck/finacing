import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('Navigating to dashboard...');
    await page.goto('http://localhost:5180', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    console.log('Taking screenshot...');
    await page.screenshot({ path: 'screenshot-debug.png', fullPage: true });
    console.log('✓ Screenshot saved: screenshot-debug.png');

    // Check for errors
    const errors = await page.evaluate(() => {
      const errors = [];
      // Check for Vue errors
      if (window.__VUE_DEVTOOLS_GLOBAL_HOOK__) {
        const app = window.__VUE_DEVTOOLS_GLOBAL_HOOK__.apps?.[0];
        if (app?._instance?.proxy?.$root?._error) {
          errors.push('Vue error: ' + app._instance.proxy.$root._error);
        }
      }
      // Check console errors
      errors.push('Console: ' + (window._consoleErrors || []).join(', '));
      return errors;
    });
    if (errors.length && errors[0]) {
      console.log('⚠️ Errors found:', errors);
    } else {
      console.log('✓ No obvious JS errors');
    }

    // Check if TrendFilter exists in DOM
    const hasFilter = await page.locator('text=/TrendFilter/').count();
    const hasFilterText = await page.locator('text=/비교할 데이터 추가/').count();
    console.log(`TrendFilter in DOM: ${hasFilter > 0}`);
    console.log('Filter text found:', hasFilterText);

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await browser.close();
  }
})();
