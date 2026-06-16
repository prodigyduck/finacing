import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(5000);

    // Access Pinia store via window
    const storeState = await page.evaluate(() => {
      // Try to access the history store
      if (window.__PINIA_STORES__) {
        const historyStore = Object.values(window.__PINIA_STORES__).find(s => s.$id === 'history');
        return {
          hasPinia: true,
          storeId: historyStore?.$id,
          hasHistory: !!historyStore?.history,
          recordCount: historyStore?.history?.record_count,
          loading: historyStore?.loading,
          error: historyStore?.error
        };
      }
      return { hasPinia: false };
    });

    console.log('=== STORE STATE ===');
    console.log(JSON.stringify(storeState, null, 2));

    // Also try clicking refresh button
    const refreshBtn = await page.locator('text=Refresh').first();
    if (await refreshBtn.isVisible()) {
      console.log('\nClicking Refresh button...');
      await refreshBtn.click();
      await page.waitForTimeout(3000);

      const storeStateAfter = await page.evaluate(() => {
        if (window.__PINIA_STORES__) {
          const historyStore = Object.values(window.__PINIA_STORES__).find(s => s.$id === 'history');
          return {
            hasHistory: !!historyStore?.history,
            recordCount: historyStore?.history?.record_count,
            loading: historyStore?.loading
          };
        }
        return {};
      });
      console.log('After Refresh:', JSON.stringify(storeStateAfter, null, 2));
    } else {
      console.log('Refresh button not visible');
    }

  } finally {
    await browser.close();
  }
})();
