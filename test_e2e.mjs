import { chromium } from 'playwright';

async function runTest() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await context.newPage();

  console.log('Navigating to Level 2 autostart...');
  await page.goto('http://localhost:3000/?level=2&autostart=1');
  await page.waitForTimeout(1000);

  // Check state
  const state = await page.evaluate(() => document.body.dataset.state);
  console.log('Body state:', state);

  // Check canvas exists
  const canvas = await page.$('canvas');
  if (!canvas) {
    throw new Error('Canvas not found!');
  }
  console.log('Canvas found!');

  // Inspect Level 2 HUD
  const levelTitle = await page.textContent('body');
  console.log('Page contains Soused s vybitou baterií:', levelTitle.includes('vybitou baterií'));

  // Move to cables at (240, 150)
  // Canvas click at (240, 150) scaled to canvas rect
  const bbox = await canvas.boundingBox();
  console.log('Canvas bbox:', bbox);

  // Helper to click on canvas virtual coordinates (720x480)
  const clickCanvasCoord = async (x, y) => {
    const clickX = bbox.x + (x / 720) * bbox.width;
    const clickY = bbox.y + (y / 480) * bbox.height;
    await page.mouse.click(clickX, clickY);
  };

  console.log('Clicking on cables in shed at (240, 150)...');
  await clickCanvasCoord(240, 150);
  // Wait for player to walk to cables and pick them up
  await page.waitForTimeout(1800);

  // Press Space to ensure interaction
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);

  // Take screenshot of cables obtained
  await page.screenshot({ path: 'test_cables_picked.png' });
  console.log('Saved test_cables_picked.png');

  // Move to car at (520, 300)
  console.log('Clicking near Škodovka at (470, 300)...');
  await clickCanvasCoord(470, 300);
  await page.waitForTimeout(2000);

  // Take screenshot showing the car tooltip label "Škodovka pana Nováka"
  await page.screenshot({ path: 'test_skodovka_label.png' });
  console.log('Saved test_skodovka_label.png');

  // Press Space / Interact to jump-start car
  console.log('Pressing Space to jump start Škodovka...');
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);

  // Take screenshot of repaired car / level complete modal
  await page.screenshot({ path: 'test_skodovka_repaired.png' });
  console.log('Saved test_skodovka_repaired.png');

  const afterState = await page.evaluate(() => document.body.dataset.state);
  console.log('After state:', afterState);

  const textAfter = await page.textContent('body');
  console.log('Contains victory text:', textAfter.includes('Motor zabublal') || textAfter.includes('Úroveň Dokončena'));

  await browser.close();
  console.log('Test completed successfully!');
}

runTest().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
