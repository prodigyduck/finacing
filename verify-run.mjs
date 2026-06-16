import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await cdp.send('Console.enable');
  await cdp.send('Runtime.enable');

  const errors = [];
  cdp.on('Console.messageAdded', ({ message }) => {
    if (message.level === 'error') {
      errors.push({
        text: message.text,
        url: message.url,
        line: message.line,
        source: message.source || ''
      });
      console.log(`[ERROR] ${message.text}`);
      console.log(`   at ${message.url}:${message.line}`);
    }
  });

  try {
    console.log('Loading http://localhost:5180...');
    await page.goto('http://localhost:5180', { waitUntil: 'networkidle' });

    // Wait for Vue to potentially mount
    await page.waitForTimeout(5000);

    console.log('\n=== ERRORS SUMMARY ===');
    if (errors.length === 0) {
      console.log('No errors found');
    } else {
      console.log(`Found ${errors.length} errors:`);
      errors.forEach((e, i) => {
        console.log(`[${i+1}] ${e.text}`);
        console.log(`    at ${e.url}:${e.line}`);
      });
    }

    // Check Vue app
    const vueState = await page.evaluate(() => {
      const app = document.querySelector('#app');
      return {
        hasContent: app?.innerHTML?.length || 0,
        hasNavDrawer: !!document.querySelector('.v-navigation-drawer'),
        hasMain: !!document.querySelector('.v-main'),
      };
    });
    console.log('\n=== DOM STATE ===');
    console.log(vueState);

  } finally {
    await browser.close();
  }
})();
