import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await cdp.send('Console.enable');
  await cdp.send('Runtime.enable');

  const logs = [];
  page.on('console', msg => {
    logs.push({ type: msg.type(), text: msg.text() });
  });

  try {
    console.log('Loading http://localhost:5180...');
    await page.goto('http://localhost:5180');

    // Wait longer for data
    console.log('Waiting for data to load...');
    await page.waitForTimeout(8000);

    // Check for metrics cards
    const metricsCard = await page.locator('text=/Latest Value/').isVisible();
    console.log('Metrics card visible:', metricsCard);

    // Check for TrendFilter text
    const filterText = await page.locator('text=/비교할 데이터 추가/').count();
    console.log('TrendFilter text found:', filterText);

    // Get all console logs
    console.log('\n=== CONSOLE LOGS ===');
    logs.forEach((log, i) => {
      if (i < 20) console.log(`[${log.type}] ${log.text}`);
    });

    // Check data section visibility
    const dataSectionVisible = await page.locator('v-container[fluid]').isVisible();
    console.log('\nData section visible:', dataSectionVisible);

    // Take screenshot
    await page.screenshot({ path: 'screenshot-final.png', fullPage: true });
    console.log('📸 Screenshot: screenshot-final.png');

  } finally {
    await browser.close();
  }
})();
