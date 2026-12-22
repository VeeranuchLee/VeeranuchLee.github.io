import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const playwrightRoot = process.env.PLAYWRIGHT_ROOT || '/tmp/nail-sparkle-qa/node_modules/playwright-core';
const { chromium } = require(playwrightRoot);
const appRoot = fileURLToPath(new URL('../../', import.meta.url));
const outRoot = process.env.SPARKLE_OUT || fileURLToPath(new URL('../../../../../../.local/state/children-games/review/nail-sparkle/', import.meta.url));
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png' };

await mkdir(outRoot, { recursive: true });

const transparentIco = Buffer.from('AAABAAEAAQEAAAEAIAAwAAAAFgAAACgAAAABAAAAAgAAAAEAIAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAA==', 'base64');
const server = http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === '/favicon.ico') {
      response.setHeader('Content-Type', 'image/x-icon');
      response.end(transparentIco);
      return;
    }
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    const target = normalize(join(appRoot, relative));
    if (!target.startsWith(appRoot)) throw new Error('bad path');
    response.setHeader('Content-Type', mime[extname(target)] || 'application/octet-stream');
    response.end(await readFile(target));
  } catch (_error) { response.statusCode = 404; response.end('Not found'); }
});
await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));

function failOnConsole(page) {
  const errors = [];
  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error') {
      errors.push(text);
      console.log('CONSOLE ERROR:', text);
    }
  });
  page.on('pageerror', err => {
    errors.push(err.message);
    console.log('PAGE ERROR:', err.message);
  });
  page.on('response', resp => {
    if (resp.status() === 404) console.log('RESPONSE 404:', resp.url());
  });
  return () => {
    if (errors.length) throw new Error(`Console errors: ${errors.join('; ')}`);
  };
}

async function resetNail(page) {
  await page.locator('[aria-label="Reset selected nail"]').click();
}

async function applyAllEffect(page, effect, polishIndex, viewport) {
  await page.locator('[data-tab="polish"]').click();
  await page.locator('[aria-label="polish color"]').nth(polishIndex).click();
  await page.locator('[data-tab="sparkle"]').click();
  await page.locator(`[aria-label="${effect}"]`).click();
  await page.locator('[aria-label="Apply this nail design to all nails"]').click();
  // Give CSS animations a frame to settle, especially on larger viewports.
  await page.waitForTimeout(150);
  const label = effect === 'none' ? 'none' : effect;
  const width = viewport.width;
  const height = viewport.height;
  await page.screenshot({ path: join(outRoot, `all-nails-${label}-${polishIndex === 0 ? 'pink' : 'dark'}-${width}x${height}.png`), fullPage: true });
}

async function handCrop(page, effect, polishIndex) {
  const label = effect === 'none' ? 'none' : effect;
  await page.locator('#handSvg').screenshot({ path: join(outRoot, `hand-crop-${label}-${polishIndex === 0 ? 'pink' : 'dark'}-1024x768.png`) });
}

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const checkConsole = failOnConsole(page);
  // Silence the automatic favicon request before navigation.
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });

  const effects = ['none', 'glitter', 'glints', 'shine', 'holo'];
  const polishes = [
    { index: 0, name: 'pink' },
    { index: 10, name: 'dark' }
  ];

  for (const { index, name } of polishes) {
    for (const effect of effects) {
      await page.setViewportSize({ width: 1024, height: 768 });
      await applyAllEffect(page, effect, index, { width: 1024, height: 768 });
      if (name === 'pink') {
        await handCrop(page, effect, index);
      }
      await page.setViewportSize({ width: 768, height: 1024 });
      await applyAllEffect(page, effect, index, { width: 768, height: 1024 });
      await resetNail(page);
    }
  }

  // Sparkle tray at landscape after a visible selection.
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.locator('[data-tab="sparkle"]').click();
  await page.locator('[aria-label="glints"]').click();
  await page.locator('[aria-label="Apply this nail design to all nails"]').click();
  await page.waitForTimeout(100);
  await page.locator('#tray').screenshot({ path: join(outRoot, 'sparkle-tray-1024x768.png') });

  // Reduced-motion capture.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('[data-tab="polish"]').click();
  await page.locator('[aria-label="polish color"]').nth(0).click();
  await page.locator('[data-tab="sparkle"]').click();
  await page.locator('[aria-label="holo"]').click();
  await page.locator('[aria-label="Apply this nail design to all nails"]').click();
  await page.waitForTimeout(100);
  await page.screenshot({ path: join(outRoot, 'reduced-motion-holo-pink-1024x768.png'), fullPage: true });

  checkConsole();
  console.log(`PASS: screenshots written to ${outRoot}`);
} finally {
  await browser.close();
  server.close();
}
