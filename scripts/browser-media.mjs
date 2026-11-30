import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const origin = process.env.TEDX_MEDIA_ORIGIN || 'http://127.0.0.1:4178';
const directory = '.cloudflare/media-gallery-verification';
await mkdir(directory, { recursive: true, mode: 0o700 });
const results = [];
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [name, options] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['mobile', devices['Pixel 7']],
  ]) {
    const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
    await context.route('**/*', route => {
      const request = route.request();
      return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())
        ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/media', { waitUntil: 'domcontentloaded' });
    const photos = page.getByRole('button', { name: /^Enlarge TEDxAmman photograph / });
    await photos.first().waitFor();
    const count = await photos.count();
    assert.ok(count >= 25, 'Expected the existing real gallery photographs');
    for (let index = 0; index < count; index++) {
      await photos.nth(index).scrollIntoViewIfNeeded();
      const thumbnail = photos.nth(index).locator('img');
      await thumbnail.evaluate(image => image.decode());
      await photos.nth(index).click();
      const expanded = page.locator('dialog[open] > img');
      await expanded.evaluate(image => image.decode());
      const state = await expanded.evaluate(image => ({
        loaded: image.naturalWidth > 0 && image.naturalHeight > 0,
        fits: image.getBoundingClientRect().width <= innerWidth,
        src: image.getAttribute('src'),
      }));
      assert.ok(state.loaded && state.fits, `${name} photograph ${index + 1}`);
      if (index === 0) await page.screenshot({ path: `${directory}/${name}.png` });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('dialog[open]'));
      await page.waitForFunction(() => document.body.style.overflow !== 'hidden');
    }
    await photos.first().click();
    const dialog = page.getByRole('dialog', { name: 'TEDxAmman photograph' });
    await dialog.getByRole('button', { name:'Previous photograph' }).click();
    await dialog.getByText(`Photo ${count} of ${count}`, { exact:true }).waitFor();
    await page.keyboard.press('ArrowRight');
    await dialog.getByText(`Photo 1 of ${count}`, { exact:true }).waitFor();
    await dialog.getByRole('button', {name:'Next photograph'}).click();
    if (name === 'mobile') {
      const enlarged = dialog.locator('img');
      await enlarged.evaluate(image => {
        const finger = (x, y) => new Touch({ identifier:1, target:image, clientX:x, clientY:y });
        image.dispatchEvent(new TouchEvent('touchstart', {bubbles:true, touches:[finger(260,160)]}));
        image.dispatchEvent(new TouchEvent('touchend', {bubbles:true, changedTouches:[finger(120,165)]}));
      });
      await dialog.getByText(`Photo 3 of ${count}`, { exact:true }).waitFor();
      await page.keyboard.press('ArrowLeft');
    }
    await dialog.getByText(`Photo 2 of ${count}`, { exact:true }).waitFor();
    await dialog.getByRole('button', {name:'Close photograph'}).click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Enlarge TEDxAmman photograph 2');
    // A failed network request must offer recovery, rather than a collapsed
    // viewer with a broken image. No emails, forms or provider writes occur.
    const imageUrl = await photos.first().locator('img').getAttribute('src');
    const absoluteUrl = new URL(imageUrl, origin).href;
    await context.route(absoluteUrl, route => route.abort());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await photos.first().click();
    await page.getByRole('alert').waitFor();
    await context.unroute(absoluteUrl);
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await page.locator('dialog[open] > img').evaluate(image => image.decode());
    await page.getByRole('button', { name: 'Close photograph', exact: true }).click();
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
    results.push({ device: name, photographs: count, thumbnails: 'passed', expanded: 'passed', navigationAndFocus: 'passed', escapeAndClose: 'passed', networkFailureAndRetry: 'passed' });
    await context.close();
  }
} finally { await browser.close(); }
await writeFile(`${directory}/results.json`, JSON.stringify({ checkedAt: new Date().toISOString(), origin, results }, null, 2), { mode: 0o600 });
console.log(JSON.stringify(results));
