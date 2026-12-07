const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE || 'playwright-core',
);
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 1050 },
      }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const url = pathToFileURL(
      process.cwd() + '/public/games/marble-workshop/index.html',
    ).href;
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    assert.equal(await page.locator('.part').count(), 8);
    await page.locator('#run').click();
    await page
      .locator('#result-title')
      .filter({ hasText: '小球到家啦' })
      .waitFor({ timeout: 15000 });
    await page.locator('#retry').click();
    await page.locator('.part[data-type=straight]').click();
    let box = await page.locator('#world').boundingBox();
    await page
      .locator('#world')
      .click({ position: { x: box.width * 0.5, y: box.height * 0.7 } });
    assert.match(await page.locator('#count').textContent(), /9 \/ 160/);
    await page.locator('#rotate').click();
    await page.locator('#copy').click();
    assert.match(await page.locator('#count').textContent(), /10 \/ 160/);
    await page.locator('#delete').click();
    await page.locator('#undo').click();
    assert.match(await page.locator('#count').textContent(), /10 \/ 160/);
    const from = await page.locator('.part[data-type=curve]').boundingBox();
    box = await page.locator('#world').boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.75, {
      steps: 8,
    });
    await page.mouse.up();
    assert.match(await page.locator('#count').textContent(), /11 \/ 160/);
    await page.locator('#save').click();
    await page.locator('#works').click();
    assert.equal(await page.locator('.saved-row').count(), 1);
    await page.locator('.saved-row button').first().click();
    assert.match(await page.locator('#count').textContent(), /11 \/ 160/);
    await page.locator('#works').click();
    const download = page.waitForEvent('download');
    await page.locator('#export').click();
    assert.match((await download).suggestedFilename(), /json$/);
    await page.locator('#close-library').click();
    await page.waitForTimeout(500);
    await page.reload();
    assert.match(await page.locator('#count').textContent(), /11 \/ 160/);
    await page.locator('#challenge').click();
    assert.equal(await page.locator('#levels button').count(), 6);
    await page.locator('#levels button').nth(2).click();
    assert.match(await page.locator('#scene-name').textContent(), /叮叮当/);
    await page.locator('#free').click();
    assert.match(await page.locator('#count').textContent(), /11 \/ 160/);
    await page.locator('#works').click();
    await page
      .locator('#import')
      .setInputFiles({
        name: 'bad.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{"version":1,"parts":[]}'),
      });
    await page.waitForFunction(() =>
      document.getElementById('toast').textContent.includes('需要'),
    );
    assert.match(await page.locator('#toast').textContent(), /需要/);
    await page.locator('#close-library').click();
    fs.mkdirSync('test-results', { recursive: true });
    await page.screenshot({
      path: 'test-results/marble-desktop.png',
      fullPage: true,
    });
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    mobile.on('pageerror', (e) => errors.push(e.message));
    await mobile.goto(url);
    assert.ok(
      await mobile.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await mobile.locator('.part[data-type=bell]').tap();
    const mb = await mobile.locator('#world').boundingBox();
    await mobile.touchscreen.tap(mb.x + mb.width * 0.5, mb.y + mb.height * 0.5);
    assert.match(await mobile.locator('#count').textContent(), /9 \/ 160/);
    await mobile.screenshot({
      path: 'test-results/marble-mobile.png',
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      'PASS: 离线示例通关、添加、拖放、旋转、复制、删除、撤销、保存重载、导出、挑战切换、非法导入、触屏与窄屏布局，无浏览器错误',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
