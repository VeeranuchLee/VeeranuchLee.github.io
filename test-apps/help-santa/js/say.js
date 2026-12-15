/* Turns an on-screen sentence into the voice clips that read it out (owner, 15 Dec 2026:
   "I want all read out.").

   Fixed words are pre-rendered phrase pieces, numbers are number words, so a generated
   question like "The workshop made 48 robots. 9 went on the sleigh. How many are left?"
   is read as: "The workshop made" 48 "robots." 9 "went on the sleigh." "How many are left?"
   tools/voice-catalogue.mjs runs every generator, splits every sentence the same way and
   writes the list of pieces to render (narration/pieces.json), so the two can't drift.
   Pure: no DOM, importable from Node. */

export function slug(text) {
  return String(text)
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

/* Maths signs are read as words: "? + 7 = 15." -> "something plus 7 equals 15." */
function words(text) {
  return String(text)
    .replace(/(^|\s)\?(?=\s)/g, "$1something")
    .replace(/\s\+\s/g, " plus ")
    .replace(/\s=\s/g, " equals ")
    .replace(/\s[−-]\s/g, " take away ")
    .replace(/\s[×x]\s/g, " times ");
}

/* [{ n: 48 } | { t: "went on the sleigh." }] */
export function split(text) {
  const out = [];
  const sentences = words(text).match(/[^.?!]+[.?!]*/g) || [];
  for (const sentence of sentences) {
    for (const part of sentence.trim().split(/(\d+)/)) {
      const piece = part.trim().replace(/^[,;:]\s*/, "");
      if (!piece) continue;
      if (/^\d+$/.test(piece)) out.push({ n: Number(piece) });
      else if (/[a-z]/i.test(piece)) out.push({ t: piece });
    }
  }
  return out;
}

export function pieceKey(text) {
  return "p/" + slug(text);
}

/* Clip keys plus a pause after each, longer at the end of a sentence. */
export function clips(text) {
  return split(text).map(function (part) {
    if (part.n != null) return { key: "numbers." + part.n, gap: 0.06 };
    return { key: pieceKey(part.t), gap: /[.?!]$/.test(part.t) ? 0.28 : 0.06 };
  });
}
