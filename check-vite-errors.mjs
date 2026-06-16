import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  // Enable console and runtime domains
  await cdp.send('Console.enable');
  await cdp.send('Runtime.enable');

  const allMessages = [];

  cdp.on('Console.messageAdded', ({ message }) => {
    allMessages.push({
      type: message.type,
      text: message.text,
      level: message.level,
      url: message.url,
      line: message.line
    });
  });

  try {
    console.log('Navigating to http://localhost:5180...');
    await page.goto('http://localhost:5180', { waitUntil: 'load' });
    await page.waitForTimeout(8000); // Wait for Vue to mount

    console.log('\n=== CONSOLE MESSAGES ===');
    if (allMessages.length === 0) {
      console.log('No console messages');
    } else {
      allMessages.forEach((msg, i) => {
        console.log(`[${i}] [${msg.level || msg.type}] ${msg.text}`);
        if (msg.url) console.log(`   at ${msg.url}:${msg.line}`);
      });
    }

    // Check for Vue errors in DOM
    const vueErrors = await page.evaluate(() => {
      const errors = [];
      // Check for Vue error boundaries
      const errorEls = document.querySelectorAll('[data-v-devtools-error]');
      errorEls.forEach(el => {
        errors.push(el.getAttribute('data-v-devtools-error'));
      });
      return errors;
    });

    if (vueErrors.length > 0) {
      console.log('\n=== VUE ERRORS ===');
      vueErrors.forEach((err, i) => console.log(`[${i}]`, err));
    }

    // Get actual #app content
    const appContent = await page.evaluate(() => {
      const app = document.querySelector('#app');
      return {
        innerHTML: app?.innerHTML?.substring(0, 1000),
        childCount: app?.children?.length || 0
      };
    });
    console.log('\n=== #app CONTENT ===');
    console.log('Children count:', appContent.childCount);
    console.log('Content preview:', appContent.innerHTML.substring(0, 200));

    await page.screenshot({ path: 'screenshot-detailed.png', fullPage: true });
    console.log('\n📸 Screenshot: screenshot-detailed.png');

  } finally {
    await browser.close();
  }
})();
