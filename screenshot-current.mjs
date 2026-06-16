import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    await page.goto('http://localhost:5180');
    await page.waitForTimeout(5000); // Wait for any initial load

    await page.screenshot({ path: 'screenshot-current-state.png', fullPage: true });
    console.log('Screenshot saved: screenshot-current-state.png');

    // Check page title and basic elements
    const title = await page.title();
    console.log('Page title:', title);

    // Count visible elements
    const cards = await page.locator('v-card').count();
    const containers = await page.locator('v-container').count();
    console.log('v-card elements:', cards);
    console.log('v-container elements:', containers);

    // Check if empty state is shown
    const emptyText = await page.locator('text=/데이터가 없습니다/').count();
    console.log('Empty state visible:', emptyText > 0);

  } finally {
    await browser.close();
  }
})();
