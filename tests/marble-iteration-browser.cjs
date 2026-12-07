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
        viewport: { width: 1440, height: 1200 },
      }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const url = pathToFileURL(
      process.cwd() + '/public/games/marble-workshop/index.html',
    ).href;
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('#run').click();
    await page
      .locator('#result-title')
      .filter({ hasText: '小球到家啦' })
      .waitFor({ timeout: 15000 });
    assert.ok(
      Number(await page.locator('#replay-position').getAttribute('max')) > 50,
    );
    await page.locator('#replay').click();
    await page.waitForTimeout(150);
    assert.match(await page.locator('#replay-label').textContent(), /回放中/);
    assert.ok(Number(await page.locator('#replay-position').inputValue()) > 0);
    await page.locator('#replay-position').fill('0');
    assert.match(await page.locator('#replay-label').textContent(), /0.0 \/ /);
    await page.locator('#trail-toggle').click();
    assert.equal(
      await page.locator('#trail-toggle').getAttribute('aria-pressed'),
      'false',
    );
    await page.locator('#trail-toggle').click();
    // A track end at (320,180), a new slope starts at (325,180); it should snap five pixels.
    await page.locator('.part[data-type=slope]').click();
    let rect = await page.locator('#world').boundingBox();
    await page
      .locator('#world')
      .click({
        position: {
          x: (rect.width * 395) / 1100,
          y: (rect.height * 200) / 650,
        },
      });
    assert.match(
      await page.locator('#connection-status').textContent(),
      /接好/,
    );
    await page.locator('#challenge').click();
    for (let i = 0; i < 6; i++) {
      await page.locator('#levels button').nth(i).click();
      assert.equal(await page.locator('#apply-reference').isVisible(), false);
      await page.locator('#hint-next').click();
      assert.match(await page.locator('#hint-title').textContent(), /提示 1/);
      await page.locator('#hint-next').click();
      assert.match(await page.locator('#hint-title').textContent(), /提示 2/);
      assert.equal(await page.locator('#apply-reference').isVisible(), false);
      await page.locator('#hint-next').click();
      await page.locator('#apply-reference').click();
      const full = await page.locator('#count').textContent();
      await page.locator('#undo').click();
      assert.notEqual(await page.locator('#count').textContent(), full);
      await page.locator('#apply-reference').click();
      await page.locator('#run').click();
      await page
        .locator('#result-title')
        .filter({ hasText: '小球到家啦' })
        .waitFor({ timeout: 15000 });
      assert.match(
        await page.locator('#levels button').nth(i).textContent(),
        /✓/,
      );
      console.log(`PASS: 第 ${i + 1} 关通过提示参考实际放球通关`);
    }
    await page.reload();
    await page.locator('#challenge').click();
    assert.equal(
      await page.locator('#levels button').filter({ hasText: '✓' }).count(),
      6,
    );
    await page.locator('#hint-next').click();
    await page.locator('#hint-next').click();
    fs.mkdirSync('test-results', { recursive: true });
    await page.screenshot({
      path: 'test-results/marble-iteration-desktop.png',
      fullPage: true,
    });
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    mobile.on('pageerror', (e) => errors.push(e.message));
    await mobile.goto(url);
    await mobile.locator('#challenge').tap();
    await mobile.locator('#hint-next').tap();
    await mobile.locator('#hint-next').tap();
    assert.ok(
      await mobile.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await mobile.screenshot({
      path: 'test-results/marble-iteration-mobile.png',
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      'PASS: 接口吸附反馈、轨迹回放与拖动、三层提示、参考撤销、六关实际通关、进度保存与触屏布局，无浏览器错误',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
