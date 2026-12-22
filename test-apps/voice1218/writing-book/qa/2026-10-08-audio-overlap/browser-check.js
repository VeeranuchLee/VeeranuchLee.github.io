/* Headless-browser audio-overlap check. Run from /Users/veeranuchleelalai/git-worktrees/children-games:
 *   node <worktree>/writing-book/qa/2026-10-08-audio-overlap/browser-check.js <base-url> <out-dir>
 * Media is stubbed (headless Chromium has no AAC): play()/pause() are wrapped to track
 * which elements are "playing" and to fire 'ended' after 1200 ms of page time. */
const { chromium } = require('playwright-core');
const fs = require('fs');
const base = process.argv[2], out = process.argv[3];
const log = []; let fails = 0;
const say = (m) => { log.push(m); console.log(m); };
const check = (ok, m) => { if (!ok) fails++; say((ok ? 'PASS ' : 'FAIL ') + m); };

const stub = () => {
  const playing = new Set(); window.__maxPlaying = 0; window.__plays = []; window.__hiddenPlays = 0;
  const P = HTMLMediaElement.prototype;
  Object.defineProperty(P, 'src', { configurable: true, get() { return this.__src || ''; }, set(v) { this.__src = new URL(v, location.href).href; } });
  Object.defineProperty(P, 'currentTime', { configurable: true, get() { return 0; }, set() {} });
  P.play = function () {
    if (document.hidden) window.__hiddenPlays++;
    playing.add(this); window.__maxPlaying = Math.max(window.__maxPlaying, playing.size);
    window.__plays.push(this.src.split('/').slice(-2).join('/'));
    const el = this, tok = (el.__t = (el.__t || 0) + 1);
    setTimeout(() => { if (el.__t === tok && playing.has(el)) { playing.delete(el); el.dispatchEvent(new Event('ended')); } }, 1200);
    return Promise.resolve();
  };
  P.pause = function () { playing.delete(this); this.__t = (this.__t || 0) + 1; };
  window.__playing = () => playing.size;
  window.__reset = () => { window.__maxPlaying = 0; window.__plays = []; window.__hiddenPlays = 0; };
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  await ctx.addInitScript(stub);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { fails++; say('FAIL pageerror ' + e.message); });
  const st = () => page.evaluate(() => ({ now: window.__playing(), max: window.__maxPlaying, plays: window.__plays.slice(), hidden: window.__hiddenPlays }));
  const reset = () => page.evaluate(() => window.__reset());
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  let first = null;
  const start = async (mode) => {
    await page.goto(base + '/index.html'); await page.waitForSelector('.mode');
    await page.click(`.mode[data-mode="${mode}"]`);
    await page.click('.level >> nth=0'); await page.waitForTimeout(300); first = await st(); await reset();
  };
  const word = () => page.evaluate(() => (document.querySelector('#picture').src.match(/([^/]+)\.[a-z]+$/) || [])[1]);

  /* ---- Write mode ---- */
  await start('write'); await shot('write-start');
  const cards = await page.$$('.wordcard');
  for (let i = 0; i < 12; i++) await cards[0].click({ delay: 0 });
  await page.waitForTimeout(100);
  let s = await st(); check(s.max <= 1 && s.now === 1, `write: 12 rapid taps on one card -> max ${s.max} playing, ${s.now} now`);
  await reset();
  for (let i = 0; i < 6; i++) { await cards[i % 2].click(); }
  s = await st(); check(s.max <= 1, `write: alternating two cards mid-clip -> max ${s.max}`);
  await reset();
  const rp = await page.$$('.playrow[data-i]');
  for (let i = 0; i < 8; i++) await rp[0].click();
  s = await st(); check(s.max <= 1, `write: 8 rapid replay taps -> max ${s.max}`);
  const badge = await page.$('.wordcard__say');
  if (badge) { await reset(); await cards[0].click(); await badge.click(); s = await st(); check(s.max <= 1, `write: word then sentence badge mid-clip -> max ${s.max}`); }
  await shot('write-mid');
  await reset();
  await rp[0].click(); await page.click('#back'); await page.waitForTimeout(100);
  s = await st(); check(s.now === 0, `write: Back mid-clip silences (${s.now} playing)`);
  await reset(); await page.waitForTimeout(3000); s = await st();
  check(s.plays.length === 0, `write: nothing starts after Back (${s.plays.length} plays in 3 s)`);
  await start('write'); await rp[0].click().catch(() => {});
  await page.evaluate(() => { const r = document.querySelector('.playrow[data-i]'); r.click(); });
  await reset();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100); s = await st(); check(s.now === 0, `write: visibilitychange(hidden) silences (${s.now})`);
  await page.waitForTimeout(2500); s = await st(); check(s.hidden === 0, `write: nothing plays while hidden (${s.hidden})`);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });

  /* ---- Find & Spell modes ---- */
  for (const mode of ['find', 'spell']) {
    await start(mode); await shot(`${mode}-start`);
    s = first; check(s.plays.length === 1 && s.max === 1, `${mode}: first question speaks once (${s.plays})`);
    await reset();
    for (let i = 0; i < 12; i++) await page.click('#hear');
    s = await st(); check(s.max <= 1 && s.now === 1, `${mode}: 12 rapid replay taps -> max ${s.max}`);
    const w = await word();
    await reset();
    for (const ch of w.split('')) { await page.click(`.key[data-key="${ch}"]`); }
    s = await st(); check(s.max <= 1, `${mode}: letters tapped rapidly -> max ${s.max} (word ${w})`);
    await shot(`${mode}-word-complete`);
    /* replay during celebration must not strand the child */
    await page.click('#hear'); await reset();
    await page.waitForTimeout(2300);
    const w2 = await word();
    s = await st(); check(w2 !== w && s.plays.some((p) => p.startsWith('words/')), `${mode}: replay mid-celebration still advances to the next question (${w} -> ${w2})`);
    check(s.max <= 1, `${mode}: next-question transition single (max ${s.max})`);
    /* back mid-celebration: no later narration */
    for (const ch of w2.split('')) await page.click(`.key[data-key="${ch}"]`);
    await page.waitForTimeout(300); await page.click('#back'); await reset();
    await page.waitForTimeout(3000); s = await st();
    check(s.now === 0 && s.plays.length === 0, `${mode}: Back during celebration -> silent, nothing queued (${s.plays.length} plays)`);
    await page.waitForSelector('.mode');
  }

  /* ---- Reward + book ---- */
  await start('find');
  for (let q = 0; q < 12; q++) {
    const w = await word(); if (!w) break;
    for (const ch of w.split('')) { await page.click(`.key[data-key="${ch}"]`).catch(() => {}); }
    await page.waitForTimeout(2050);
    if (await page.$('#sticker')) break;
  }
  if (await page.$('#sticker')) {
    await shot('reward'); await reset();
    await page.waitForTimeout(1200); s = await st();
    check(s.plays.some((p) => p.startsWith('words/')) && s.max <= 1, `reward: sticker word plays once, no overlap (${s.plays})`);
    await reset(); await page.click('#sticker'); await page.click('#sticker'); await page.click('#home'); await page.waitForTimeout(100);
    s = await st(); check(s.now === 0 && s.max <= 1, `reward: rapid sticker taps then Home -> silent (${s.now}), max ${s.max}`);
    await reset(); await page.waitForTimeout(2000); s = await st(); check(s.plays.length === 0, 'reward: nothing starts after Home');
  } else say('NOTE reward screen not reached in this run');

  say(fails ? `RESULT: ${fails} FAILED` : 'RESULT: ALL PASSED');
  fs.writeFileSync(`${out}/log.txt`, log.join('\n') + '\n');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
