import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('Loading dashboard...');
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(5000);

    // Try calling API directly from browser
    console.log('\n=== CALLING API FROM BROWSER ===');
    const apiResult = await page.evaluate(async () => {
      try {
        const response = await fetch('http://localhost:8000/api/v1/history?year=2026');
        const data = await response.json();
        return {
          ok: response.ok,
          status: response.status,
          recordCount: data.record_count,
          hasRecords: data.records && data.records.length > 0
        };
      } catch (error) {
        return {
          ok: false,
          error: error.message
        };
      }
    });
    console.log('API Result:', JSON.stringify(apiResult, null, 2));

    // Check what's in historyStore
    console.log('\n=== CHECKING STORE ===');
    const storeCheck = await page.evaluate(() => {
      // Try to find Vue devtools hook
      const hook = window.__VUE_DEVTOOLS_GLOBAL_HOOK__;
      if (hook && hook.apps && hook.apps[0]) {
        const app = hook.apps[0];
        return {
          hasVueApp: true,
          appInstanceId: app._instance?.uid,
        };
      }
      return { hasVueApp: false };
    });
    console.log('Vue check:', JSON.stringify(storeCheck, null, 2));

    // Finally, take a screenshot
    await page.screenshot({ path: 'screenshot-api-check.png', fullPage: true });
    console.log('\n📸 Screenshot: screenshot-api-check.png');

  } finally {
    await browser.close();
  }
})();
