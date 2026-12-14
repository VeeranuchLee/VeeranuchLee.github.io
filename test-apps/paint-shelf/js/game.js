/* Paint Shelf rules. No DOM.
   The child fills a blank shelf, then checks. Correct pots lock.
   Wrong pots go back down and leave a blob of their own colour.
   Each failed check also records one try row. At most eight rows are kept.
   A check with an empty spot changes nothing. */

import { STAGES } from "./stages.js?v=173364868-20261214232820";

export const STAGE_COUNT = STAGES.length;
export const BOX_EVERY = 3;
export const BOX_COUNT = 8;
export const BLOB_CAP = 5;
const TRY_CAP = 8;
/* v1 was the splat-matching game. Those saves do not fit this shelf. */
export const SAVE_KEY = "paintShelf.v2";

function shuffleInPlace(list, random) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    let j = Math.floor(Number(random()) * (i + 1));
    if (!Number.isFinite(j) || j < 0) j = 0;
    if (j > i) j = i;
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

export function sameOrder(left, right) {
  if (!left || !right || left.length !== right.length || left.length === 0) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (String(left[i]).toLowerCase() !== String(right[i]).toLowerCase()) return false;
  }
  return true;
}

/** A secret order. Never the same order the pots start in. */
export function dealSecret(colours, random = Math.random) {
  const secret = colours.slice();
  let guard = 0;
  shuffleInPlace(secret, random);
  while (sameOrder(secret, colours) && guard < 24) {
    shuffleInPlace(secret, random);
    guard += 1;
  }
  if (sameOrder(secret, colours) && secret.length > 1) {
    const first = secret[0];
    secret[0] = secret[1];
    secret[1] = first;
  }
  return secret;
}

export function createProgress(saved) {
  const stageNum = Number(saved && saved.stage);
  const stage = Number.isInteger(stageNum) && stageNum >= 1 && stageNum <= STAGE_COUNT ? stageNum : 1;
  const openedNum = Number(saved && saved.openedBoxes);
  const openedBoxes = Number.isInteger(openedNum) && openedNum >= 0 && openedNum <= BOX_COUNT ? openedNum : 0;
  const thirdsNum = Number(saved && saved.paintedThirds);
  const paintedThirds = Number.isInteger(thirdsNum) && thirdsNum >= 0 && thirdsNum <= 3 ? thirdsNum : 0;
  const grandOpen = !!(saved && saved.grandOpen);
  return {
    stage,
    openedBoxes,
    paintedThirds,
    grandOpen,
    finished: !!(saved && saved.finished) && grandOpen,
  };
}

export function createSession(progress, random = Math.random) {
  const stage = progress && progress.stage >= 1 && progress.stage <= STAGE_COUNT ? progress.stage : 1;
  const colours = STAGES[stage - 1].colours.slice();
  const secret = dealSecret(colours, random);
  return {
    stage,
    secret,
    pots: colours.map((colour) => ({ colour, at: null, locked: false })),
    blobs: colours.map(() => []),
    blobTurns: colours.map(() => []),
    tries: [],
    row: 1,
    checks: 0,
    hint: null,
  };
}

function snapshot(progress) {
  return {
    stage: progress.stage,
    openedBoxes: progress.openedBoxes,
    paintedThirds: progress.paintedThirds,
    grandOpen: progress.grandOpen,
    finished: progress.finished,
  };
}

function refused(reason) {
  return {
    ok: false,
    reason,
    hint: null,
    completed: false,
    allCorrect: false,
    boxOpened: false,
    grandOpened: false,
  };
}

function potAt(session, spotIndex) {
  return session.pots.findIndex((pot) => pot.at === spotIndex);
}

/**
 * Move pots[potIndex]. spotIndex null puts it back on the pot shelf.
 * An occupied spot swaps the two pots. Locked pots never move.
 */
export function placePot(session, potIndex, spotIndex) {
  if (!session || !session.pots) return refused("ignored");
  const pot = session.pots[potIndex];
  if (!pot || pot.locked) return refused(pot && pot.locked ? "locked" : "ignored");

  if (spotIndex === null) {
    if (pot.at === null) return { ok: true, reason: "same" };
    pot.at = null;
    session.hint = null;
    return { ok: true, reason: "shelf" };
  }

  const spot = Number(spotIndex);
  const n = session.secret.length;
  if (!Number.isInteger(spot) || spot < 0 || spot >= n) return refused("ignored");
  if (pot.at === spot) return { ok: true, reason: "same" };

  // A colour already splashed behind a spot is known not to go there: it bounces
  // back instead of being placed again (art review round 3: a child could read the
  // splash as "put this colour here", so the game itself must not let that stick).
  if (session.blobs[spot] && session.blobs[spot].includes(pot.colour)) return refused("tried");

  const otherIndex = potAt(session, spot);
  if (otherIndex >= 0) {
    const other = session.pots[otherIndex];
    if (other.locked) return refused("locked");
    if (pot.at !== null && session.blobs[pot.at] && session.blobs[pot.at].includes(other.colour)) return refused("tried");
    other.at = pot.at;
    pot.at = spot;
    session.hint = null;
    return { ok: true, reason: "swapped" };
  }

  pot.at = spot;
  session.hint = null;
  return { ok: true, reason: "placed" };
}

function blobTurn(colour, spotIndex, index) {
  let n = spotIndex * 17 + index * 29;
  const text = String(colour);
  for (let i = 0; i < text.length; i += 1) n += text.charCodeAt(i) * (i + 3);
  return (n % 31) - 15;
}

function makeHint(session) {
  const n = session.secret.length;
  for (let i = 0; i < n; i += 1) {
    if (potAt(session, i) >= 0) continue;
    const want = session.secret[i].toLowerCase();
    const potIndex = session.pots.findIndex((pot) => pot.colour.toLowerCase() === want && !pot.locked);
    if (potIndex < 0) continue;
    return { potIndex, spotIndex: i };
  }
  return null;
}

/**
 * Judge the active shelf. Empty spots refuse the check.
 * Correct pots lock. Wrong pots return to the shelf and paint a blob.
 * The third failed check (and each one after) hints one pot and its spot.
 */
export function checkShelf(progress, session) {
  if (!progress || !session || !session.secret) return refused("ignored");
  const n = session.secret.length;
  const filled = [];
  for (let i = 0; i < n; i += 1) {
    const index = potAt(session, i);
    if (index < 0) return refused("empty");
    filled.push(index);
  }

  session.checks += 1;
  /* Read before the loop locks anything, so a pot that was already green
     is "locked" and one that turns green on this try is "right". */
  const lockedBefore = filled.map((index) => !!session.pots[index].locked);
  const judged = [];
  let allCorrect = true;
  for (let i = 0; i < n; i += 1) {
    const pot = session.pots[filled[i]];
    const correct = pot.colour.toLowerCase() === session.secret[i].toLowerCase();
    judged.push({
      spotIndex: i,
      potIndex: filled[i],
      colour: pot.colour,
      correct,
    });
    if (correct) {
      pot.locked = true;
    } else {
      allCorrect = false;
      session.blobs[i].push(pot.colour);
      session.blobTurns[i].push(blobTurn(pot.colour, i, session.blobs[i].length));
      if (session.blobs[i].length > BLOB_CAP) {
        session.blobs[i].shift();
        session.blobTurns[i].shift();
      }
    }
  }

  if (allCorrect) {
    const finishedStage = progress.stage;
    const third = ((finishedStage - 1) % BOX_EVERY) + 1;
    progress.paintedThirds = third;
    let boxOpened = false;
    if (third === BOX_EVERY) {
      const boxes = Math.min(BOX_COUNT, finishedStage / BOX_EVERY);
      if (boxes > progress.openedBoxes) {
        progress.openedBoxes = boxes;
        boxOpened = true;
      }
    }
    let grandOpened = false;
    if (finishedStage >= STAGE_COUNT) {
      progress.grandOpen = true;
      progress.finished = true;
      grandOpened = true;
    } else {
      progress.stage = finishedStage + 1;
    }
    session.hint = null;
    return {
      ok: true,
      reason: "checked",
      allCorrect: true,
      completed: true,
      judged,
      hint: null,
      finishedStage,
      paintingIndex: Math.floor((finishedStage - 1) / BOX_EVERY),
      paintedThirds: third,
      boxOpened,
      grandOpened,
      progress: snapshot(progress),
    };
  }

  const row = [];
  for (let i = 0; i < n; i += 1) {
    if (!judged[i].correct) row.push({ state: "wrong", colour: judged[i].colour });
    else if (lockedBefore[i]) row.push({ state: "locked" });
    else row.push({ state: "right" });
  }
  session.tries.push(row);
  if (session.tries.length > TRY_CAP) session.tries.shift();
  session.pots.forEach((pot) => {
    if (!pot.locked) pot.at = null;
  });
  session.row += 1;
  const hint = session.checks >= 3 ? makeHint(session) : null;
  session.hint = hint;
  return {
    ok: true,
    reason: "checked",
    allCorrect: false,
    completed: false,
    judged,
    hint,
    finishedStage: progress.stage,
    paintingIndex: Math.floor((progress.stage - 1) / BOX_EVERY),
    paintedThirds: progress.paintedThirds,
    boxOpened: false,
    grandOpened: false,
    progress: snapshot(progress),
  };
}

export function publicState(progress, session) {
  const n = session.secret.length;
  const spots = [];
  const locked = [];
  for (let i = 0; i < n; i += 1) {
    const index = potAt(session, i);
    if (index < 0) {
      spots.push(null);
      locked.push(false);
    } else {
      spots.push(session.pots[index].colour);
      locked.push(!!session.pots[index].locked);
    }
  }
  return {
    stage: progress.stage,
    stageCount: STAGE_COUNT,
    row: session.row,
    spots,
    locked,
    secret: session.secret.slice(),
    pots: session.pots.map((pot) => ({
      colour: pot.colour,
      at: pot.at,
      locked: !!pot.locked,
    })),
    blobs: session.blobs.map((list) => list.slice()),
    tries: session.tries.map((cells) => cells.map((cell) => {
      const copy = { state: cell.state };
      if (cell.colour) copy.colour = cell.colour;
      return copy;
    })),
    openedBoxes: progress.openedBoxes,
    paintedThirds: progress.paintedThirds,
    grandOpen: !!progress.grandOpen,
    finished: !!progress.finished,
  };
}

export function playAgain(progress) {
  progress.stage = 1;
  progress.finished = false;
  progress.openedBoxes = 0;
  progress.paintedThirds = 0;
  progress.grandOpen = false;
  return progress;
}

export function resetProgress() {
  return createProgress(null);
}
