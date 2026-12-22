import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const playwrightRoot = process.env.PLAYWRIGHT_ROOT || '/tmp/kbpw/node_modules/playwright-core';
const { chromium } = require(playwrightRoot);
const appRoot = '/Users/veeranuchleelalai/git-worktrees/children-games/nail-salon-accessories/nail-salon-app/';
const qaRoot = '/Users/veeranuchleelalai/git-worktrees/children-games/nail-salon-accessories/nail-salon-app/qa/2026-09-30-more-accessories/';
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.json':'application/json' };

const transparentIco = Buffer.from('AAABAAEAAQEAAAEAIAAwAAAAFgAAACgAAAABAAAAAgAAAAEAIAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAA==','base64');
const server = http.createServer(async (request,response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    if (pathname === '/favicon.ico') { response.setHeader('Content-Type','image/x-icon'); response.end(transparentIco); return; }
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    const target = normalize(join(appRoot,relative));
    if (!target.startsWith(appRoot)) throw new Error('bad path');
    response.setHeader('Content-Type',mime[extname(target)]||'application/octet-stream');
    response.end(await readFile(target));
  } catch (_error) { response.statusCode=404; response.end('Not found'); }
});
const directFile = process.env.NAIL_SALON_FILE_MODE === '1';
if (!directFile) await new Promise(resolve=>server.listen(4174,'127.0.0.1',resolve));

function failOnConsole(page) {
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error' && !/favicon/i.test(msg.text())) errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(err.message));
  return () => { if (errors.length) throw new Error(`Console errors: ${errors.join('; ')}`); };
}

const browser = await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:directFile?['--allow-file-access-from-files']:[]});
try {
  for (const [width,height] of [[1024,768],[768,1024]]) {
    const page = await browser.newPage({viewport:{width,height}});
    const checkConsole = failOnConsole(page);
    page.on('response', res => { if (!res.ok()) console.log('NON-OK', res.status(), res.url()); });
    await page.goto(directFile?`file://${appRoot}index.html`:'http://127.0.0.1:4174/',{waitUntil:'networkidle'});
    await page.locator('[data-tab="accessories"]').click();
    const choiceButtons = await page.locator('.tray .choice').all();
    const labels = [];
    for (const b of choiceButtons) labels.push(await b.getAttribute('aria-label'));
    console.log(`${width}x${height} tray labels:`, labels);
    for (const accepted of ['flower-ring','star-ring','rainbow-band-ring','gem-solitaire-ring','friendship-thread-bracelet','moon-star-charm-bracelet']) {
      assert.ok(labels.includes(accepted), `${accepted} present at ${width}x${height}`);
    }
    for (const rejected of ['rainbow-bangle-bracelet','daisy-chain-bracelet']) {
      assert.ok(!labels.includes(rejected), `${rejected} absent at ${width}x${height}`);
    }
    for (const b of choiceButtons) {
      const box = await b.boundingBox();
      assert.ok(box && box.width>=64 && box.height>=64, `tray target at least 64px at ${width}x${height}: ${JSON.stringify(box)}`);
    }
    // pattern tab targets are not obscured by tray height differences
    await page.locator('[data-tab="pattern"]').click();
    const patternButtons = await page.locator('.tray .choice').all();
    assert.ok(patternButtons.length>0, `pattern choices render at ${width}x${height}`);
    for (const b of patternButtons) {
      assert.ok(await b.isVisible(), `pattern choice visible (not covered) at ${width}x${height}`);
    }
    await page.locator('[data-tab="polish"]').click();
    const polishButtons = await page.locator('.tray .choice').all();
    assert.ok(polishButtons.length>0, `polish/colour choices render at ${width}x${height}`);
    for (const b of polishButtons) {
      assert.ok(await b.isVisible(), `polish colour choice visible (not covered) at ${width}x${height}`);
    }
    await page.screenshot({path:join(qaRoot,`tray-check-${width}x${height}.png`),fullPage:true});
    checkConsole();
    await page.close();
  }
  console.log('PASS: corrected accessory set is present, targets >=64px, and pattern/colour tabs are unobscured at 1024x768 and 768x1024.');
} finally {
  await browser.close();
  if (!directFile) server.close();
}
