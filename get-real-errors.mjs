import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  const pageErrors = [];
  page.on('pageerror', error => {
    pageErrors.push({
      name: error.name,
      message: error.message,
      stack: error.stack
    });
    console.log('=== PAGE ERROR ===');
    console.log(`Name: ${error.name}`);
    console.log(`Message: ${error.message}`);
    console.log(`Stack: ${error.stack}`);
  });

  try {
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(8000);

    console.log('\n=== PAGE ERRORS SUMMARY ===');
    if (pageErrors.length === 0) {
      console.log('No page errors detected');
    } else {
      console.log(`Found ${pageErrors.length} errors`);
    }

    // Also check unhandled rejections
    const rejections = await page.evaluate(() => {
      return window._unhandledRejections || [];
    });
    if (rejections && rejections.length > 0) {
      console.log('\n=== UNHANDLED REJECTIONS ===');
      rejections.forEach((r, i) => console.log(`[${i}]`, r));
    }

  } finally {
    await browser.close();
  }
})();
