# handwriting/ — do not edit anything in this folder

`letters.js` and `strokes.js` here are **byte-identical copies** of
`writing-book/letters.js` and `writing-book/strokes.js`. They are written by

```
node spelling-exam-app/tools/port-handwriting.js --write
```

and `--check` — the default, and what `scripts/preflight.sh` runs — refuses a copy that
differs from its source by a single byte. An edit made here is reverted by the next
`--write` and fails the commit before that.

**Why a copy and not an import.** Each release copies one directory into the public site:
`spelling-exam-app` at `/spelling-exam/`, `writing-book` at `/writing-book/`. A page under
`/spelling-exam/` has no path to the other app's files offline and no reliable one online,
so the engine has to live in this app's own directory. The parity gate is what stops the
copy quietly becoming a fork.

**To change the engine:**

1. edit `writing-book/strokes.js` (or `letters.js`);
2. run `node spelling-exam-app/tools/port-handwriting.js --write`;
3. **re-run `writing-book/qc/grading.html` by hand** — 858 + 522 + 31 checks, and
   `writing-book/README.md` makes it mandatory after any change to `score()`. It is not in
   preflight and no agent can run it. The port gate proves the two files match; it proves
   nothing about whether the grader is still right.

Write Words is built on this engine and adds nothing to it: no letterform geometry, no
stroke grader, no pointer capture, no demonstration painter. If you find yourself writing
one of those in `app.js`, that is the bug.
