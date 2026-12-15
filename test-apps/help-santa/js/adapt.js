/* Adaptive levels for Help Santa. Pure, no DOM.
   State is { level, streak }. Level stays inside 1..6.
   Right on try 1: streak += 1; at 2, level += 1 and streak = 0.
   Wrong on try 1: no change (the hint is showing; the round is not over).
   Right on try 2: streak = 0, level unchanged.
   Wrong on try 2: level -= 1, streak = 0.
   Extended from math-app/engine/story-quiz-adapt.js, whose cap is 5. */

export function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n)) return 1;
  if (n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

export function nextState(state, outcome) {
  const level = clampLevel(state && state.level);
  const streak = state && Number.isFinite(state.streak) ? state.streak : 0;
  const attempt = outcome && outcome.try;
  const correct = !!(outcome && outcome.correct);
  if (attempt === 1 && correct) {
    const nextStreak = streak + 1;
    if (nextStreak >= 2) return { level: clampLevel(level + 1), streak: 0 };
    return { level, streak: nextStreak };
  }
  if (attempt === 1 && !correct) return { level, streak };
  if (attempt === 2 && correct) return { level, streak: 0 };
  if (attempt === 2 && !correct) return { level: clampLevel(level - 1), streak: 0 };
  return { level, streak };
}

/* Band 5-6 starts a job at 2. Band 7-9 starts at 4. */
export function bandStart(band) {
  return band === "7-9" ? 4 : 2;
}
