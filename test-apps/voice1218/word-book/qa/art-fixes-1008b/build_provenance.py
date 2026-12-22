#!/usr/bin/env python3
"""Write reproducible provenance hashes for the six accepted card changes."""

import hashlib
import json
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "word-book" / "qa" / "art-fixes-1008b"
BASE = "300e9670a"
RESTORES = {
    "glasses.eyewear": "4ffe25fa7bbf665a65a9336f519850e8d431c7e5",
    "sequence.ordered-series": "6cf7ab234772837405c0f029ab2624c735b3625d",
    "seven.number": "5326404dd457c874350635282b154efea7d92b8c",
    "verb.word-class": "95feca641c212686432ad54666e8bdb608599a1e",
}
GENERATED = {
    "useful.helpful-for-a-purpose": {
        "prompt_summary": "Preserve the cosy blanket tent, two children, torch and inward-facing open book while regenerating natural consistent cartoon eyes directed at the book and coherent hands.",
        "qa": "PASS on attempt 1 without caveat at master size and filed 480x360 runtime size; eyes, gaze, hands, torch grip, book orientation and scene meaning passed.",
    },
    "news.reports-of-events": {
        "prompt_summary": "Replace the full human scene with one child-friendly open newspaper showing only globe and ship picture panels plus abstract grey text lines, on a soft background.",
        "qa": "PASS on attempt 1 without caveat at master size and filed 480x360 runtime size; no person or hand and no readable words.",
    },
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    return digest(path.read_bytes())


def git_digest(revision, sense):
    path = f"word-book/assets/words/{sense}.webp"
    return digest(subprocess.check_output(["git", "show", f"{revision}:{path}"], cwd=ROOT))


def main():
    restored = []
    for sense, revision in RESTORES.items():
        runtime = ROOT / "word-book" / "assets" / "words" / f"{sense}.webp"
        restored.append({
            "sense": sense,
            "action": "restored by owner choice, 2026-10-08",
            "source_revision": revision,
            "source_runtime_sha256": git_digest(revision, sense),
            "runtime": str(runtime.relative_to(ROOT)),
            "runtime_sha256": file_digest(runtime),
            "supersedes_runtime_sha256": git_digest(BASE, sense),
            "master": None,
            "master_note": "No corresponding pre-redraw master exists in the tracked source revision or current intake.",
            "qa": "PASS: visually matched the owner-described before picture and byte-matched the historical runtime source.",
        })

    generated = []
    for sense, notes in GENERATED.items():
        master = ROOT / "shared-data" / "dictionary" / "art" / "incoming" / "art-fixes-1008b" / "_filed" / f"{sense}.png"
        runtime = ROOT / "word-book" / "assets" / "words" / f"{sense}.webp"
        generated.append({
            "sense": sense,
            "accepted_attempt": 1,
            "tool": "Codex built-in image generation/editing",
            "mode": "reference-based redraw of current card",
            "master": str(master.relative_to(ROOT)),
            "master_sha256": file_digest(master),
            "runtime": str(runtime.relative_to(ROOT)),
            "runtime_sha256": file_digest(runtime),
            "supersedes_runtime_sha256": git_digest(BASE, sense),
            **notes,
        })

    payload = {
        "date": "2026-10-08",
        "task": "coordination/tasks/2026-10-08-1644-codex-wordbook-art-fixes-1008b.md",
        "base_commit": BASE,
        "restored_outputs": restored,
        "generated_outputs": generated,
        "rejected_attempts": [],
        "qa_artifacts_sha256": {"before-after.webp": file_digest(OUT / "before-after.webp")},
    }
    path = OUT / "provenance.json"
    path.write_text(json.dumps(payload, indent=2) + "\n")
    print(path)


if __name__ == "__main__":
    main()
