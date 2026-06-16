import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  const errors = [];

  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  try {
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(3000);

    console.log('=== Console Errors ===');
    if (errors.length > 0) {
      errors.forEach((err, i) => console.log(`[${i + 1}]`, err));
    } else {
      console.log('No console errors');
    }

    // Check Vue app status
    const vueStatus = await page.evaluate(() => {
      const app = document.querySelector('#app');
      return {
        hasApp: !!app,
        appContent: app?.innerHTML?.substring(0, 200),
      };
    });
    console.log('\n=== Vue App Status ===');
    console.log('Has #app:', vueStatus.hasApp);
    console.log('Content preview:', vueStatus.appContent?.substring(0, 100));

  } finally {
    await browser.close();
  }
})();
