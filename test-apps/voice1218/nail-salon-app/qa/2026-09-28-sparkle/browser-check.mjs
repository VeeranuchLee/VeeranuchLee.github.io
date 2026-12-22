import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const playwrightRoot = process.env.PLAYWRIGHT_ROOT || '/tmp/nail-sparkle-qa/node_modules/playwright-core';
const { chromium } = require(playwrightRoot);
const appRoot = fileURLToPath(new URL('../../', import.meta.url));
const qaRoot = fileURLToPath(new URL('./', import.meta.url));
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png' };

const transparentIco = Buffer.from('AAABAAEAAQEAAAEAIAAwAAAAFgAAACgAAAABAAAAAgAAAAEAIAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAA==','base64');
const server = http.createServer(async (request,response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    if (pathname === '/favicon.ico') {
      response.setHeader('Content-Type','image/x-icon');
      response.end(transparentIco);
      return;
    }
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    const target = normalize(join(appRoot,relative));
    if (!target.startsWith(appRoot)) throw new Error('bad path');
    response.setHeader('Content-Type',mime[extname(target)]||'application/octet-stream');
    response.end(await readFile(target));
  } catch (_error) { response.statusCode=404; response.end('Not found'); }
});
await new Promise(resolve=>server.listen(4173,'127.0.0.1',resolve));

function failOnConsole(page) {
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(err.message));
  return () => { if (errors.length) throw new Error(`Console errors: ${errors.join('; ')}`); };
}

const browser = await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try {
  const page = await browser.newPage({viewport:{width:1024,height:768}});
  const checkConsole = failOnConsole(page);
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
  await page.locator('[data-tab="polish"]').click();
  await page.locator('[aria-label="polish color"]').nth(10).click();
  await page.locator('[data-tab="sparkle"]').click();
  for (const effect of ['glitter','glints','shine','holo']) {
    await page.locator(`[aria-label="${effect}"]`).click();
    assert.equal(await page.locator(`[data-sparkle-effect="${effect}"]`).count(),1,`${effect} renders on the selected dark nail`);
    await page.screenshot({path:join(qaRoot,`live-dark-${effect}-1024x768.png`),fullPage:true});
  }

  await page.locator('[data-tab="polish"]').click();
  await page.locator('[aria-label="polish color"]').nth(11).click();
  await page.locator('[data-tab="sparkle"]').click();
  await page.locator('[aria-label="glints"]').click();
  await page.screenshot({path:join(qaRoot,'live-light-glints-1024x768.png'),fullPage:true});

  await page.setViewportSize({width:768,height:1024});
  await page.screenshot({path:join(qaRoot,'live-light-glints-768x1024.png'),fullPage:true});

  await page.emulateMedia({reducedMotion:'reduce'});
  for (const selector of ['.light-glint','.shine-band','.holo-drift']) {
    await page.locator('[data-tab="sparkle"]').click();
    const effect = selector === '.light-glint' ? 'glints' : selector === '.shine-band' ? 'shine' : 'holo';
    await page.locator(`[aria-label="${effect}"]`).click();
    assert.equal(await page.locator(selector).first().evaluate(node=>getComputedStyle(node).animationName),'none',`${selector} is paused for reduced motion`);
  }
  checkConsole();
  console.log(`PASS: live sparkle browser screenshots and reduced-motion checks written to ${qaRoot}`);
} finally {
  await browser.close();
  server.close();
}
