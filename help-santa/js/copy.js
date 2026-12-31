/* On-screen lines. The spoken twins live in voice/lines.json with the same words. */

export const PRAISE = [
  ["praise.1", "Lovely work."],
  ["praise.2", "You did it."],
  ["praise.3", "That is right."],
  ["praise.4", "Nice one."],
  ["praise.5", "Super helping."],
  ["praise.6", "Yes, that is it."],
  ["praise.7", "Wonderful."],
  ["praise.8", "Santa will be glad."],
];

export const TRY = [
  ["try.again.1", "Nearly! Here is a hint."],
  ["try.again.2", "Good try. Look here."],
  ["try.again.3", "Almost. This may help."],
];

export const INTRO = {
  add: "add.intro",
  baubles: "baubles.intro",
  spell: "spell.intro",
  lights: "lights.intro",
  logic: "logic.intro",
  sacks: "sacks.intro",
  world: "world.intro",
  route: "route.intro",
  box: "box.intro",
  slide: "slide.intro",
};

export const HINT = {
  add: "add.hint",
  baubles: "baubles.hint",
  spell: "spell.hint",
  lights: "lights.hint",
  logic: "logic.hint",
  sacks: "sacks.hint",
  world: "world.hint",
  route: "route.hint",
  box: "box.hint",
  slide: "slide.hint",
};

export const TITLES = {
  add: "Add and take away",
  baubles: "Bauble rules",
  spell: "Spell the tag",
  lights: "Light the tree",
  logic: "Whose present?",
  sacks: "Equal sacks",
  world: "Around the world",
  route: "Sleigh route",
  box: "Fit the box",
  slide: "Slide the picture",
};

/* Jobs that finish themselves and count hint presses (hint() returns the count). */
export const PUZZLES = ["lights", "route", "box", "slide"];

export const FINALE_GO = "Off you go, Santa!";

/* A title or name read on its own still ends like a sentence. */
export function asSentence(text) {
  return /[.?!]$/.test(text) ? text : text + ".";
}

export const ANSWER_SHOWN = "Here is the answer. You put it in place.";
