/* Paint Shelf rules. No DOM. A wrong spot never changes progress. */

import { STAGES, colourOf } from "./stages.js?v=f66d50612-20261213164028";

export const STAGE_COUNT = STAGES.length;
export const BOX_EVERY = 3;
export const BOX_COUNT = 8;
export const SAVE_KEY = "paintShelf.v1";

export function normaliseTarget(entry) {
  if (typeof entry === "string") return { colour: entry, mix: null };
  return {
    colour: entry.colour,
    mix: Array.isArray(entry.mix) ? entry.mix.slice() : null,
  };
}

function shuffleInPlace(list, random) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    let j = Math.floor(random() * (i + 1));
    if (j < 0) j = 0;
    if (j > i) j = i;
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

export function aligned(jars, spots) {
  if (!jars || !spots || jars.length !== spots.length || jars.length === 0) return false;
  for (let i = 0; i < jars.length; i += 1) {
    if (String(jars[i].colour).toLowerCase() !== String(spots[i].colour).toLowerCase()) return false;
  }
  return true;
}

function shuffleJars(spots, random) {
  const jars = spots.map((spot) => ({ colour: spot.colour, mix: null }));
  let guard = 0;
  shuffleInPlace(jars, random);
  while (aligned(jars, spots) && guard < 32) {
    shuffleInPlace(jars, random);
    guard += 1;
  }
  if (aligned(jars, spots) && jars.length > 1) {
    const first = jars[0];
    jars[0] = jars[1];
    jars[1] = first;
  }
  return jars;
}

/** Shuffle columns and jars. Jars are never left each under their own spot. */
export function dealTargets(targets, random = Math.random) {
  const spots = targets.map(normaliseTarget);
  shuffleInPlace(spots, random);
  return { spots, jars: shuffleJars(spots, random) };
}

/* Light and dark of one hue stay neighbours. Only the pair order is shuffled. */
function dealShadeTargets(targets, pairs, random) {
  const used = Object.create(null);
  const blocks = [];
  pairs.forEach((pair) => {
    const block = [];
    pair.forEach((colour) => {
      const key = String(colour).toLowerCase();
      used[key] = true;
      let found = null;
      for (let i = 0; i < targets.length; i += 1) {
        if (colourOf(targets[i]).toLowerCase() === key) {
          found = targets[i];
          break;
        }
      }
      block.push(normaliseTarget(found || colour));
    });
    blocks.push(block);
  });
  const rest = [];
  targets.forEach((entry) => {
    if (!used[colourOf(entry).toLowerCase()]) rest.push(normaliseTarget(entry));
  });
  if (rest.length) blocks.push(rest);
  shuffleInPlace(blocks, random);
  for (let i = 0; i < blocks.length; i += 1) shuffleInPlace(blocks[i], random);
  const spots = [];
  for (let i = 0; i < blocks.length; i += 1) {
    for (let j = 0; j < blocks[i].length; j += 1) spots.push(blocks[i][j]);
  }
  return { spots, jars: shuffleJars(spots, random) };
}

export function createProgress(saved) {
  const stageNum = Number(saved && saved.stage);
  const stage = Number.isInteger(stageNum) && stageNum >= 1 && stageNum <= STAGE_COUNT ? stageNum : 1;
  const openedNum = Number(saved && saved.openedBoxes);
  const openedBoxes = Number.isInteger(openedNum) && openedNum >= 0 && openedNum <= BOX_COUNT ? openedNum : 0;
  const grandOpen = !!(saved && saved.grandOpen);
  return {
    stage,
    openedBoxes,
    grandOpen,
    finished: !!(saved && saved.finished) && grandOpen,
  };
}

export function createSession(progress, random = Math.random) {
  const stage = progress && progress.stage >= 1 && progress.stage <= STAGE_COUNT ? progress.stage : 1;
  const def = STAGES[stage - 1];
  const deal = def.shadePairs
    ? dealShadeTargets(def.targets, def.shadePairs, random)
    : dealTargets(def.targets, random);
  return {
    stage,
    spots: deal.spots,
    jars: deal.jars.map((jar) => ({
      colour: jar.colour,
      placedAt: null,
      wrongs: 0,
    })),
  };
}

function snapshot(progress) {
  return {
    stage: progress.stage,
    openedBoxes: progress.openedBoxes,
    grandOpen: progress.grandOpen,
    finished: progress.finished,
  };
}

function ignored(progress) {
  return {
    ok: false,
    reason: "ignored",
    hintSpot: null,
    completed: false,
    boxOpened: false,
    grandOpened: false,
    progress: snapshot(progress),
  };
}

export function correctSpotIndex(session, jarIndex) {
  const jar = session.jars[jarIndex];
  if (!jar) return -1;
  const want = jar.colour.toLowerCase();
  return session.spots.findIndex((spot) => spot.colour.toLowerCase() === want);
}

/**
 * Place jars[jarIndex] onto spots[spotIndex].
 * A match sticks. Anything else leaves progress and placement unchanged.
 * The second wrong try on that jar sets hintSpot to the matching spot.
 */
export function placeJar(progress, session, jarIndex, spotIndex) {
  const jar = session && session.jars ? session.jars[jarIndex] : null;
  const spot = session && session.spots ? session.spots[spotIndex] : null;
  if (!progress || !jar || !spot || jar.placedAt !== null) return ignored(progress || {});

  if (jar.colour.toLowerCase() !== spot.colour.toLowerCase()) {
    jar.wrongs += 1;
    const hintSpot = jar.wrongs === 2 ? correctSpotIndex(session, jarIndex) : null;
    return {
      ok: false,
      reason: "wrong",
      hintSpot: hintSpot >= 0 ? hintSpot : null,
      completed: false,
      boxOpened: false,
      grandOpened: false,
      progress: snapshot(progress),
    };
  }

  const occupied = session.jars.some((other) => other.placedAt === spotIndex);
  if (occupied) return ignored(progress);

  jar.placedAt = spotIndex;
  const completed = session.jars.every((item) => item.placedAt !== null);
  let boxOpened = false;
  let grandOpened = false;
  if (completed) {
    const finishedStage = progress.stage;
    const boxes = Math.min(BOX_COUNT, Math.floor(finishedStage / BOX_EVERY));
    if (boxes > progress.openedBoxes) {
      progress.openedBoxes = boxes;
      boxOpened = true;
    }
    if (finishedStage >= STAGE_COUNT) {
      grandOpened = true;
      progress.grandOpen = true;
      progress.finished = true;
    } else {
      progress.stage = finishedStage + 1;
    }
  }
  return {
    ok: true,
    reason: "placed",
    hintSpot: null,
    completed,
    boxOpened,
    grandOpened,
    progress: snapshot(progress),
  };
}

export function playAgain(progress) {
  // A new round wraps the gifts again, so replaying has rewards to open too.
  progress.stage = 1;
  progress.finished = false;
  progress.openedBoxes = 0;
  progress.grandOpen = false;
  return progress;
}

export function resetProgress() {
  return createProgress(null);
}

export { colourOf };
