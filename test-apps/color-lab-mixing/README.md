# Color Lab

**Status: stage 1 prototype. Not published and not registered for release.**

Color Lab is a proposed touch-first Art Hub activity for children aged about 4–8. It has two
rooms:

- **Explore Colors** — browse, compare, and hear useful colour words through large visual
  examples.
- **Mix Colors** — combine paint drops and discover all 372 colors in the Explore collection.
  Turn on White & Black for tints and shades.

The aim is broad, low-pressure exposure to colour vocabulary. Commercial pencil and crayon sets
are evidence of names children may meet, not the app's taxonomy, data model, appearance, or brand.

## Relationship to the other colour projects

- `color-book/` is an unbuilt concept about understanding colour: vocabulary, perception, colour
  relationships, culture, and design judgment. Its README says other projects already behave as
  though Color Book is the repository's authority on colour vocabulary, but the owner has not
  decided that authority.
- `coloring-app/` is the shipped Little Color Garden making tool. Its fixed 36-colour Pixel
  palette and 48-colour Coloring palette help children choose colours for pictures; they do not
  define natural-language colour categories.
- Color Lab is an interactive vocabulary-and-mixing prototype. The owner chose a neutral
  `shared-data/colour-vocabulary/` source for both Color Lab and Color Book; neither app owns it.

## Files

| File | Purpose |
|---|---|
| `briefs/2026-10-05-color-lab.md` | Owner brief, preserved verbatim and always private |
| `RESEARCH.md` | Dataset, licence, naming, brand, and mixing research |
| `PROPOSAL.md` | Proposed model, activities, progression, UX, scoring, and validation plan |
| `work_progress_and_other_discussion.md` | Newest-first decision and discussion trail |
| `index.html`, `styles.css`, `app.js` | Touch-first prototype UI |
| `explore-colors.json` | Complete eleven-family, 372-card Explore shelf, with sources, Mix-vocabulary flags, examples, comparisons, and spacing evidence |
| `mix-targets.json` | 23 range-scored targets for the optional challenge |
| `audio-plan.json` | Offline colour-name render list; the 104 newest Explore clips await rendering |
| `audio/colour-names/available-clips.json` | Reviewed clips that the app may play |
| `mixing-model.js` | Deterministic simple Oklab mixing model |
| `explore-recipes.json`, `reachability-report-explore.md` | Discovery ratios and the shortest playable recipe for every Explore color |
| `reachability-report.md`, `reachability-report-wk.md` | Historical six-drop target challenge audits |
| `tests/` | Node tests and report generator/checker |
| `.publish-manifest` | Potential publication boundary; the app remains unpublished |

The app reads the shared ISCC–NBS vocabulary plus 257 curated CC0 xkcd survey names.
Each Explore card pairs a tinted painted crayon with a swatch and its name. Expanded cards
show a Mix recipe. A checkmark appears when a color is found in Mix. Reviewed name clips
play where available.

Normal Mix uses the existing five paints and distinct ratios that cover the collection
in at most eight drops per recipe. Ratios outside the existing color tolerance have a
small set of catalogued bowl colors. The mixer is playful and deterministic.

From the app directory, run `node tests/run-tests.js` for browser-free checks and
`node tools/explore-reachability.mjs` for the complete recipe audit. Use `--write` to
regenerate the recipe data and report after changing the Explore catalogue or mixer.
