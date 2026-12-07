const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE || 'playwright-core',
);
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 1280, height: 1000 },
      }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(
      pathToFileURL(process.cwd() + '/public/games/marble-workshop/index.html')
        .href,
    );
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    assert.equal(await page.locator('.part').count(), 9);
    assert.match(
      await page.locator('[data-type=spring]').getAttribute('aria-label'),
      /普通弹簧/,
    );
    assert.match(
      await page.locator('[data-type=launcher]').getAttribute('title'),
      /主动加速/,
    );
    for (const [type, x] of [
      ['spring', 0.35],
      ['launcher', 0.65],
    ]) {
      await page.locator(`[data-type=${type}]`).click();
      const r = await page.locator('#world').boundingBox();
      await page
        .locator('#world')
        .click({ position: { x: r.width * x, y: r.height * 0.8 } });
    }
    await page.locator('#save').click();
    let saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('marble-workshop-v1')),
    );
    assert.equal(saved[0].version, 2);
    assert.ok(saved[0].parts.some((p) => p.type === 'spring'));
    assert.ok(saved[0].parts.some((p) => p.type === 'launcher'));
    await page.waitForTimeout(500);
    await page.reload();
    await page.locator('#save').click();
    saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('marble-workshop-v1')),
    );
    assert.ok(saved[1].parts.some((p) => p.type === 'spring'));
    assert.ok(saved[1].parts.some((p) => p.type === 'launcher'));
    const old = {
      version: 1,
      parts: [
        { id: 1, type: 'spawn', x: 500, y: 100, angle: 0 },
        { id: 2, type: 'spring', x: 500, y: 400, angle: 0 },
        { id: 3, type: 'cup', x: 700, y: 500, angle: 0 },
      ],
    };
    await page.locator('#works').click();
    await page
      .locator('#import')
      .setInputFiles({
        name: 'old.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(old)),
      });
    await page.waitForFunction(() =>
      document.getElementById('toast').textContent.includes('导入成功'),
    );
    await page.locator('#save').click();
    saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('marble-workshop-v1')),
    );
    assert.equal(saved[2].parts.find((p) => p.id === 2).type, 'launcher');
    await page.locator('#challenge').click();
    await page.locator('#levels button').nth(3).click();
    assert.ok(await page.locator('[data-type=spring]').isVisible());
    assert.ok(await page.locator('[data-type=launcher]').isVisible());
    assert.match(await page.locator('#hint-text').textContent(), /弹射器/);
    assert.deepEqual(errors, []);
    console.log(
      'PASS: 两种道具独立选择与保存、v2 重载保留、v1 旧作品迁移、第四关道具说明，无浏览器错误',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
