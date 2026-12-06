/* PICTURE CLUES (owner note 2026-12-06, "Spelling Stars - Picture clue quiz").
   Keyed by week index (0-based, the index into SETS in app.js), then by word. Each clue is a
   short question for a 6-7-year-old whose answer is that word; it never contains the word.
   Each has a picture at assets/clues/<word>.webp that supports the clue without showing the
   written answer, and the question read aloud at assets/audio/clue/<word>.m4a
   (tools/build-clue-audio.py reads THIS file -- keep it one JSON object after the "=").
   A week with no entry here simply has no Picture clue step. */
window.CLUES={
 "4": {
  "big": "An elephant is very large. What is another word for large?",
  "small": "An ant is very little. What is another word for little?",
  "happy": "You are smiling and laughing. How do you feel?",
  "sad": "A tear rolls down your cheek and your smile is gone. How do you feel?",
  "new": "Nobody has played with this toy yet. It is not old. It is …?"
 },
 "5": {
  "box": "It is made of cardboard, and its flaps fold shut on top. What is it?",
  "vase": "We put flowers in water in this glass pot. What is it called?",
  "basket": "We carry a picnic in it. It is woven and has a handle. What is it?",
  "flower": "What has soft petals on a green stem and smells sweet?",
  "balloon": "What do you fill with air so it floats on a string?"
 }
};
