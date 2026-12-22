#!/usr/bin/env node
/* smoke-test.mjs — local headless smoke of the Space Trivia pilot at both iPad
   orientations (768x1024 portrait, 1024x768 landscape), before staging on the
   Test Hub. Shares the QA-PLAN.md §G rubric but is a machine smoke, not the
   §B–G human pass: it proves the start screen, a full playthrough of all 15
   questions (two 10-question missions per orientation), right AND wrong
   answering in both modes, every image loading, a clean console, and no
   horizontal scroll. It also enumerates the spoken lines against
   narration/clips.json so the staging report can say exactly which lines have
   clips and which play nothing. It renders nothing — screenshots are saved as
   PNG beside it (converted to WebP by the calling turn) but the app's voice
   plays no clip because the manifest is empty.

   Uses playwright-core (installed under /tmp/kbpw when not resolvable) and the
   Chromium from the ms-playwright cache. Run with the app served at BASE_URL:
     python3 -m http.server 8137 --bind 127.0.0.1   (from space-trivia/)
     NODE_PATH=/tmp/kbpw/node_modules node space-trivia/qa/testhub-2026-09-25/smoke-test.mjs

   Exit code 0 = smoke clean. Every defect is printed and the full record is
   saved to report.json for the turn's report.
*/
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, '..', '..');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8137/';
const CHROME = process.env.CHROME ||
  '/Users/veeranuchleelalai/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';

/* playwright-core may be installed under /tmp/kbpw (see the turn's instructions);
   resolve it explicitly because NODE_PATH does not apply to ESM imports. */
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || '/tmp/kbpw/node_modules/playwright-core');

/* --- fixture truth: the pilot records, from the file the app ships ---------- */
const questions = JSON.parse(readFileSync(join(APP, 'questions', 'questions.json'), 'utf8'));
const qById = new Map(questions.map((q) => [q.id, q]));
const clips = JSON.parse(readFileSync(join(APP, 'narration', 'clips.json'), 'utf8'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SETTLE = 550; // app swallows taps for SETTLE_MS=450 after every screen change

const report = {
  base: BASE,
  clipsManifest: { audioReady: clips.audioReady, lineCount: Object.keys(clips.lines || {}).length },
  viewports: {},
  union: { count: 0, ids: [] },
  issues: { console: [], pageerrors: [], failedRequests: [], httpErrors: [], overflow: [] },
};

/* The complete set of spoken lines the app keys clips by: every record text
   the code may speak, plus the two app-side lines that are in no record
   (TEACH_LINE "Have another look." and the LETTERS miss-2 first-letter
   lines, both flagged TODO(owner-approval) in app.js). */
function spokenLineSet() {
  const set = new Set();
  for (const q of questions) {
    for (const f of ['questionVoiceText', 'questionText', 'correctVoiceText', 'retryVoiceText', 'teachingFactText']) {
      if (q[f]) set.add(q[f].trim());
    }
  }
  set.add('Have another look.');
  for (const q of questions) {
    if (q.answerMode === 'LETTERS') {
      set.add('It starts with ' + q.correctAnswer.trim().charAt(0).toUpperCase() + '.');
    }
  }
  return [...set].sort();
}

const spokenLines = spokenLineSet();
report.spokenLines = {
  total: spokenLines.length,
  withClips: spokenLines.filter((l) => clips.lines && clips.lines[l]),
  withoutClips: spokenLines.filter((l) => !(clips.lines && clips.lines[l])),
};

/* --------------------------------------------------------------- page probes */
function overflowInfo(page) {
  return page.evaluate(() => {
    const d = document.scrollingElement || document.documentElement;
    return { scrollW: d.scrollWidth, clientW: d.clientWidth };
  });
}

function currentQuestion(page) {
  /* Identify the live question from the art well (image id) and, when the
     global lexical binding is visible to the injected function, the app's own
     state. The image id is the reliable half: all 15 pilot records are
     contextual with a shipped picture. */
  return page.evaluate(() => {
    let st = null;
    try {
      if (typeof state !== 'undefined' && state.queue && state.queue[state.i]) {
        const q = state.queue[state.i];
        st = { i: state.i, len: state.queue.length, mode: q.answerMode, correctAnswer: q.correctAnswer, id: q.id };
      }
    } catch (e) {}
    const img = document.querySelector('#q-art img');
    const src = img ? img.getAttribute('src') : '';
    const m = /assets\/images\/([\w-]+)\.webp$/.exec(src || '');
    return {
      id: m ? m[1] : null,
      st,
      imgPresent: !!img,
      imgLoaded: img ? (img.complete && img.naturalWidth > 0) : false,
      imgSrc: src,
      pill: (document.querySelector('#pill') || {}).textContent || '',
      feedback: (document.querySelector('#q-feedback') || {}).textContent || '',
      screen: [...document.querySelectorAll('.screen')].find((s) => !s.hidden)?.id || 'none',
    };
  });
}

/* ------------------------------------------------------------ MC: wrong, right */
async function mcWrongThenRight(page, correctAnswer) {
  await page.evaluate((correct) => {
    const b = [...document.querySelectorAll('#answer-area .choice')]
      .find((x) => !x.disabled && x.dataset.choice !== correct);
    if (!b) throw new Error('no enabled wrong choice to tap');
    b.click();
  }, correctAnswer);
  await sleep(400);
  const afterWrong = await page.evaluate(() => ({
    retired: document.querySelectorAll('#answer-area .choice.retired').length,
    feedback: (document.querySelector('#q-feedback') || {}).textContent || '',
  }));
  await page.evaluate((correct) => {
    const b = [...document.querySelectorAll('#answer-area .choice')]
      .find((x) => x.dataset.choice === correct && !x.disabled);
    if (!b) throw new Error('no enabled correct choice to tap');
    b.click();
  }, correctAnswer);
  return afterWrong;
}

/* ------------------------------------------------ LETTERS: wrong row, then right */
async function lettersWrongThenRight(page, q) {
  /* Permute the dealt pool order into something that is NOT the answer. */
  const poolOrder = await page.evaluate(() =>
    [...document.querySelectorAll('#letters-board .pool .tile')].map((t) => t.textContent.toUpperCase()));
  const answer = q.correctAnswer.trim().toUpperCase();
  let wrongPerm = poolOrder;
  if (wrongPerm.join('') === answer) wrongPerm = [...poolOrder].reverse();
  if (wrongPerm.join('') === answer) throw new Error('cannot build a wrong permutation for ' + q.id);

  await page.evaluate(async (perm) => {
    /* Tiles are wired on pointerdown (the tap-vs-drag handler, app.js:1274-1277),
       so a synthetic click never reaches them: dispatch the pointer pair. */
    const tap = (el) => {
      const opts = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType: 'touch', clientX: 0, clientY: 0 };
      el.dispatchEvent(new PointerEvent('pointerdown', opts));
      el.dispatchEvent(new PointerEvent('pointerup', opts));
    };
    for (const letter of perm) {
      const t = [...document.querySelectorAll('#letters-board .pool .tile')]
        .find((x) => x.textContent.toUpperCase() === letter);
      if (!t) throw new Error('no pool tile for letter ' + letter);
      tap(t);
      await new Promise((r) => setTimeout(r, 80));
    }
  }, wrongPerm);
  await sleep(400);

  const afterWrong = await page.evaluate(() => ({
    win: !!document.querySelector('#letters-board .bslots.win'),
    poolTiles: document.querySelectorAll('#letters-board .pool .tile').length,
    feedback: (document.querySelector('#q-feedback') || {}).textContent || '',
    revealWord: (document.querySelector('#letters-board .reveal-word') || {}).textContent || '',
  }));

  /* Build the answer from the pool, letter by letter. The miss-1 reset keeps
     correctly-placed letters in their slots (§5.3 resetWrongTiles), so those
     are NOT in the pool any more — first unplace every placed tile back to
     the bank, then tap the answer's letters in order. A pool tile always
     lands in the first empty slot, so tapping answer order assembles the
     answer exactly. Tiles answer pointerdown and state rules everything, so
     taps on nodes detached by the re-render still place their tile. */
  await page.evaluate(async (ans) => {
    const tap = (el) => {
      const opts = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType: 'touch', clientX: 0, clientY: 0 };
      el.dispatchEvent(new PointerEvent('pointerdown', opts));
      el.dispatchEvent(new PointerEvent('pointerup', opts));
    };
    for (const t of [...document.querySelectorAll('#letters-board .bslots .tile')]) {
      tap(t);
      await new Promise((r) => setTimeout(r, 50));
    }
    for (const ch of ans) {
      const t = [...document.querySelectorAll('#letters-board .pool .tile')]
        .find((x) => x.textContent.toUpperCase() === ch && !x.classList.contains('fixed'));
      if (!t) throw new Error('no pool tile for answer letter ' + ch + ' (after unplacing ' + ans + ')');
      tap(t);
      await new Promise((r) => setTimeout(r, 80));
    }
  }, answer);
  return afterWrong;
}

/* ------------------------------------------------------------- one question */
async function playQuestion(page, visited, label, shot) {
  await sleep(SETTLE);
  const cur = await currentQuestion(page);
  if (!cur.id || !qById.has(cur.id)) {
    throw new Error('unknown question on screen (id=' + cur.id + ', src=' + cur.imgSrc + ')');
  }
  if (shot === 'question') await page.screenshot({ path: join(HERE, `shot-question-${label}-${cur.id}.png`) });
  visited.add(cur.id);
  const q = qById.get(cur.id);

  if (!cur.imgLoaded) {
    throw new Error('image failed for ' + q.id + ' (present=' + cur.imgPresent + ' src=' + cur.imgSrc + ')');
  }

  const rec = { id: q.id, mode: q.answerMode, wrong: null };
  const overflow = await overflowInfo(page);
  if (overflow.scrollW > overflow.clientW + 1) {
    report.issues.overflow.push(`${label} ${q.id} scroll ${overflow.scrollW}>${overflow.clientW}`);
  }

  if (q.answerMode === 'MC') {
    rec.wrong = await mcWrongThenRight(page, q.correctAnswer);
    if (shot === 'wrong') await page.screenshot({ path: join(HERE, `shot-wrong-${label}-${cur.id}.png`) });
    await page.waitForSelector('#answer-area .choice.right', { timeout: 8000 });
    rec.right = await page.evaluate(() => ({
      right: document.querySelectorAll('#answer-area .choice.right').length,
      settled: document.querySelectorAll('#answer-area .choice.settled').length,
    }));
    if (shot === 'right') await page.screenshot({ path: join(HERE, `shot-right-${label}-${cur.id}.png`) });
  } else {
    rec.wrong = await lettersWrongThenRight(page, q);
    if (shot === 'wrong') await page.screenshot({ path: join(HERE, `shot-wrong-${label}-${cur.id}.png`) });
    await page.waitForSelector('#letters-board .bslots.win', { timeout: 8000 });
    rec.right = await page.evaluate(() => ({
      win: true,
      revealWord: (document.querySelector('#letters-board .reveal-word') || {}).textContent || '',
    }));
    if (shot === 'right') await page.screenshot({ path: join(HERE, `shot-right-${label}-${cur.id}.png`) });
  }
  await page.waitForSelector('#next-btn', { timeout: 10000 });
  await page.click('#next-btn');
  return rec;
}

/* ---------------------------------------------------------------- a mission */
async function playMission(page, visited, label, allScreens) {
  for (let qi = 0; qi < 10; qi++) {
    const rec = await playQuestion(page, visited, label, null);
    report.viewports[label].questions.push(rec);
  }
  await page.waitForSelector('#screen-complete:not([hidden])', { timeout: 10000 });
  const done = await page.evaluate(() => ({
    sub: (document.querySelector('#done-sub') || {}).textContent || '',
    factCards: document.querySelectorAll('#learned-cards .fact-card').length,
    again: !!document.querySelector('#again'),
  }));
  if (done.sub !== 'You explored 10 questions.' || done.again !== true) {
    throw new Error('mission complete screen wrong: ' + JSON.stringify(done));
  }
  report.viewports[label].complete = done;
}

/* -------------------------------------------------------------- one viewport */
async function runViewport(browser, width, height, label) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  report.viewports[label] = { questions: [], complete: null, complete2: null };
  page.on('console', (m) => { if (m.type() === 'error') report.issues.console.push(`${label}: ${m.text()}`); });
  page.on('pageerror', (e) => report.issues.pageerrors.push(`${label}: ${String(e)}`));
  page.on('requestfailed', (r) => report.issues.failedRequests.push(`${label}: ${r.url()} :: ${r.failure() ? r.failure().errorText : '?'}`));
  page.on('response', (r) => { if (r.status() >= 400) report.issues.httpErrors.push(`${label}: ${r.status()} ${r.url()}`); });

  await page.goto(BASE + 'index.html', { waitUntil: 'load' });
  await page.waitForSelector('#screen-start:not([hidden])');
  await page.screenshot({ path: join(HERE, `shot-start-${label}.png`) });
  const title = (await page.textContent('.app-title')).trim();
  const play = await page.isVisible('#play');
  const hub = await page.getAttribute('#hub-link', 'href');
  const overStart = await overflowInfo(page);
  if (overStart.scrollW > overStart.clientW + 1) {
    report.issues.overflow.push(`${label} start scroll ${overStart.scrollW}>${overStart.clientW}`);
  }
  if (title !== 'Space Trivia' || !play || hub !== 'https://veeranuchlee.github.io/space/') {
    throw new Error(`${label}: start screen wrong (title=${title} play=${play} hub=${hub})`);
  }

  /* Mission 1 — screenshot moments ride along: 'question' on q1, then the
     wrong- and right-answer states of the first question whose mode offers
     them (every question here answers wrong-then-right, so the first two
     questions cover both states). */
  await sleep(600); // the app swallows taps for SETTLE_MS after page boot
  await page.click('#play');
  await page.waitForSelector('#screen-question:not([hidden])');
  const visited = new Set();
  for (let qi = 0; qi < 10; qi++) {
    const shot = qi === 0 ? 'question' : qi === 1 ? 'wrong' : qi === 2 ? 'right' : null;
    const rec = await playQuestion(page, visited, label, shot);
    report.viewports[label].questions.push(rec);
  }
  await page.waitForSelector('#screen-complete:not([hidden])', { timeout: 10000 });
  report.viewports[label].complete = await page.evaluate(() => ({
    sub: (document.querySelector('#done-sub') || {}).textContent || '',
    factCards: document.querySelectorAll('#learned-cards .fact-card').length,
  }));

  /* Mission 2 — weights the draw toward the five unseen questions, so the
     union of the two missions covers all 15 pilot records. */
  await sleep(600); // settle window after the complete screen appeared
  await page.click('#again');
  await page.waitForSelector('#screen-question:not([hidden])');
  await playMission(page, visited, label, false);
  report.viewports[label].union = { count: 0, ids: [] };

  const unionIds = new Set(report.viewports[label].questions.map((q) => q.id));
  report.viewports[label].union.count = unionIds.size;
  report.viewports[label].union.ids = [...unionIds].sort();
  await ctx.close();
}

/* ------------------------------------------------------------------- driver */
const browser = await chromium.launch({ headless: true, executablePath: CHROME });
await runViewport(browser, 768, 1024, 'p768x1024');
await runViewport(browser, 1024, 768, 'l1024x768');
await browser.close();

/* Union of ids seen across both missions and both orientations. */
const all = new Set();
for (const v of Object.values(report.viewports)) {
  for (const q of v.questions) all.add(q.id);
}
report.union.count = all.size;
report.union.ids = [...all].sort();

writeFileSync(join(HERE, 'report.json'), JSON.stringify(report, null, 2));

/* ------------------------------------------------------------------ verdict */
const BENIGN_404 = /(?:data\/questions\.json|favicon\.ico|icons\.png)/;
const failures = [];
if (report.union.count !== questions.length) failures.push(`union ${report.union.count}/${questions.length}`);
for (const v of Object.keys(report.viewports)) {
  const vp = report.viewports[v];
  if (vp.questions.length !== 20) failures.push(`${v}: ${vp.questions.length}/20 questions played`);
  if (!vp.complete) failures.push(`${v}: mission 1 never completed`);
  if (vp.union.count !== questions.length) failures.push(`${v}: union ${vp.union.count}/15 in two missions`);
}
/* Console: "Failed to load resource: 404" lines are the browser objecting to
   the app's deliberate data/questions.json absence (app.js:357-367), the
   favicon and an icons.png probe — none an app error; the URLs are judged in
   the httpErrors pass. Anything else in the console is a real error. */
const consoleReal = report.issues.console.filter((l) => !/Failed to load resource/.test(l));
if (consoleReal.length) failures.push(`console errors: ${consoleReal.length} ${consoleReal.join(' | ')}`);
if (report.issues.pageerrors.length) failures.push(`page errors: ${report.issues.pageerrors.length}`);
const img404 = report.issues.httpErrors.filter((h) => h.includes('assets/images/'));
if (img404.length) failures.push(`image 404s: ${img404.length}`);
const httpUnexpected = report.issues.httpErrors.filter((h) => !BENIGN_404.test(h));
if (httpUnexpected.length) failures.push(`unexpected http errors: ${httpUnexpected.length} ${httpUnexpected.join(' | ')}`);
if (report.issues.overflow.length) failures.push(`horizontal overflow: ${report.issues.overflow.length}`);
if (report.issues.failedRequests.length) {
  const unexpected = report.issues.failedRequests.filter((f) => !BENIGN_404.test(f));
  if (unexpected.length) failures.push(`unexpected failed requests: ${unexpected.length} ${unexpected.join(' | ')}`);
}

console.log('union of question ids seen (both orientations):', report.union.ids.join(', '));
console.log('questions covered:', report.union.count, '/', questions.length);
console.log('spoken lines: total', report.spokenLines.total,
  '| with clips', report.spokenLines.withClips.length,
  '| without clips', report.spokenLines.withoutClips.length,
  '(audioReady:', clips.audioReady + ')');
console.log('issues — console:', report.issues.console.length,
  '| pageerrors:', report.issues.pageerrors.length,
  '| httpErrors:', report.issues.httpErrors.length,
  '| failedRequests:', report.issues.failedRequests.length,
  '| overflow:', report.issues.overflow.length);
for (const e of report.issues.console) console.log('  console:', e);
for (const e of report.issues.pageerrors) console.log('  pageerror:', e);
for (const e of report.issues.httpErrors) console.log('  http:', e);
for (const e of report.issues.failedRequests) console.log('  failed:', e);
for (const e of report.issues.overflow) console.log('  overflow:', e);

if (failures.length) {
  console.log('\nSMOKE FAIL:\n - ' + failures.join('\n - '));
  process.exit(1);
}
console.log('\nSMOKE PASS: both orientations, all 15 questions, right and wrong in both modes, images load, console clean, no horizontal scroll.');
process.exit(0);