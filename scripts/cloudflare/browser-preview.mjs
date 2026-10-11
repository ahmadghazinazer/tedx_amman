import { chromium, webkit, devices } from 'playwright';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const production = process.argv.includes('--production');
const origin = production ? 'https://tedxamman.org' : 'https://tedxamman-preview.ahmadghazinazer.workers.dev';
const results = [];
const scenarios = [
  { name: 'Chrome desktop', type: chromium, options: { channel: 'chrome' }, device: { viewport: { width: 1440, height: 900 } } },
  { name: 'Android Chrome', type: chromium, options: { channel: 'chrome' }, device: devices['Pixel 7'] },
  { name: 'WebKit desktop', type: webkit, options: {}, device: { viewport: { width: 1440, height: 900 } } },
  { name: 'iPhone WebKit', type: webkit, options: {}, device: devices['iPhone 13'] },
];
const paths = ['/', '/speakers', '/sponsors', '/legacy', '/tickets', '/media', '/theme', '/schedule', '/location', '/about', '/contact', '/ourteam'];
for (const scenario of scenarios) {
  const browser = await scenario.type.launch({ headless: true, ...scenario.options });
  const context = await browser.newContext({ ...scenario.device, reducedMotion: 'reduce' });
  // No submissions, login attempts, or payment/provider interactions. Only the
  // selected site's public pages and GET APIs may load during this browser audit.
  await context.route('**/*', async route => {
    const request = route.request(); const url = new URL(request.url());
    if (['data:','blob:'].includes(url.protocol)) return route.continue();
    if (url.origin !== origin || !['GET','HEAD'].includes(request.method())) return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message.replace(/https?:\/\/[^\s]+/g, value => { try { const url = new URL(value); return url.origin + url.pathname; } catch { return '[URL redacted]'; } })));
  for (const path of paths) {
    errors.length = 0;
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(900);
    const state = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth + 2,
      crashed: document.body.innerText.includes('Something went wrong'),
      textLength: document.body.innerText.length,
      brokenImages: [...document.images].filter(image => image.complete && image.naturalWidth === 0 && image.src.startsWith(location.origin)).map(image => new URL(image.src).pathname),
    }));
    const result = { browser: scenario.name, path, ...state, errors: [...errors] };
    results.push(result);
    if (state.overflow || state.crashed || state.brokenImages.length || errors.length) console.log(JSON.stringify(result));
  }
  await browser.close();
}
await writeFile(production ? '.cloudflare/browser-production-verification.json' : '.cloudflare/browser-preview-verification.json', JSON.stringify({ checkedAt: new Date().toISOString(), origin, checks: results.length, results, physicalDevicesTested: false, externalRequestsBlocked: true }, null, 2));
const failures = results.filter(item => item.overflow || item.crashed || item.brokenImages.length || item.errors.length);
console.log(`${production ? 'Production' : 'Preview'} browser checks: ${results.length}; issues: ${failures.length}. Chrome and WebKit, desktop and mobile emulation; no writes.`);
assert.equal(failures.length, 0, JSON.stringify(failures, null, 2));
