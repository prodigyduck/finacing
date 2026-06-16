import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  const allLogs = [];

  // Capture all console messages
  page.on('console', msg => {
    allLogs.push({
      type: msg.type(),
      text: msg.text(),
      location: msg.location()
    });
  });

  // Capture page errors
  page.on('pageerror', err => {
    allLogs.push({
      type: 'PAGE_ERROR',
      text: err.toString(),
      stack: err.stack
    });
  });

  try {
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(5000);

    console.log('=== ALL CONSOLE LOGS ===');
    allLogs.forEach((log, i) => {
      console.log(`[${i}] [${log.type}] ${log.text}`);
      if (log.stack) console.log('   Stack:', log.stack);
    });

    // Check if Vue mounted
    const vueMounted = await page.evaluate(() => {
      const app = document.querySelector('#app');
      const inner = app?.innerHTML || '';
      return {
        hasContent: inner.length > 100,
        innerLength: inner.length,
        hasVueApp: !!window.__VUE_DEVTOOLS_GLOBAL_HOOK__?.apps?.length
      };
    });
    console.log('\n=== VUE MOUNT STATUS ===');
    console.log(vueMounted);

  } finally {
    await browser.close();
  }
})();
