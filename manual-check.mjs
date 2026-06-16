import { chromium } from 'playwright';
import fs from 'fs';

(async () => {
  // Launch with viewport and keep open for manual inspection
  const browser = await chromium.launch({
    headless: false,
    slowMo: 100 // Slow down for visibility
  });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  // Capture all console output
  const consoleLogs = [];
  page.on('console', msg => {
    consoleLogs.push({
      type: msg.type(),
      text: msg.text(),
      location: msg.location()
    });
    // Also print to terminal
    console.log(`[${msg.type()}] ${msg.text()}`);
  });

  // Capture page errors
  const pageErrors = [];
  page.on('pageerror', err => {
    pageErrors.push(err.toString());
    console.error('PAGE ERROR:', err.toString());
  });

  try {
    console.log('Navigating to http://localhost:5180...\n');
    await page.goto('http://localhost:5180');

    console.log('Waiting 10 seconds for Vue to mount and data to load...');
    console.log('CHECK THE BROWSER WINDOW - DevTools (F12) should be open\n');

    await page.waitForTimeout(10000);

    // Save logs to file
    fs.writeFileSync('/tmp/console-logs.json', JSON.stringify(consoleLogs, null, 2));
    fs.writeFileSync('/tmp/page-errors.json', JSON.stringify(pageErrors, null, 2));

    console.log('\n=== SUMMARY ===');
    console.log(`Console logs: ${consoleLogs.length}`);
    console.log(`Page errors: ${pageErrors.length}`);

    if (pageErrors.length > 0) {
      console.log('\n=== ERRORS ===');
      pageErrors.forEach((e, i) => console.log(`[${i+1}]`, e));
    }

    console.log('\nLogs saved to /tmp/console-logs.json');
    console.log('Press Ctrl+C to close browser when done inspecting...');

    // Keep browser open
    await new Promise(resolve => {
      process.on('SIGINT', resolve);
    });

  } finally {
    await browser.close();
  }
})();
