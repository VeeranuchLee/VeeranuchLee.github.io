#!/usr/bin/env python3
"""Write reproducible provenance hashes for the five accepted card fixes."""

import hashlib
import json
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "word-book" / "qa" / "art-fixes-1008"
BASE = "6b1ff61f2695963c41335d0298dfc1d992ffc12c"
ATTEMPTS = {
    "like.enjoy": 2,
    "music.organised-sound": 2,
    "my.belonging-to-speaker": 1,
    "news.reports-of-events": 1,
    "north.direction": 1,
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    return digest(path.read_bytes())


def old_digest(sense):
    path = f"word-book/assets/words/{sense}.webp"
    return digest(subprocess.check_output(["git", "show", f"{BASE}:{path}"], cwd=ROOT))


def main():
    generated = []
    for sense, attempt in ATTEMPTS.items():
        master = ROOT / "shared-data" / "dictionary" / "art" / "incoming" / "art-fixes-1008" / "_filed" / f"{sense}.png"
        runtime = ROOT / "word-book" / "assets" / "words" / f"{sense}.webp"
        generated.append({
            "sense": sense,
            "accepted_attempt": attempt,
            "tool": "Codex built-in image generation/editing",
            "mode": "reference-based edit of current card",
            "master": str(master.relative_to(ROOT)),
            "master_sha256": file_digest(master),
            "runtime": str(runtime.relative_to(ROOT)),
            "runtime_sha256": file_digest(runtime),
            "supersedes_runtime_sha256": old_digest(sense),
            "qa": "PASS without caveat at master size and filed 480x360 runtime size under the redraw27 standard.",
        })
    payload = {
        "date": "2026-10-08",
        "task": "coordination/tasks/2026-10-08-1047-codex-wordbook-art-fixes-1008.md",
        "base_commit": BASE,
        "generated_outputs": generated,
        "not_fixed": [],
        "rejected_attempts": [
            {"sense": "like.enjoy", "attempt": 1, "reason": "Book illustrations remained upright to the outside viewer and upside down for the girl."},
            {"sense": "music.organised-sound", "attempt": 1, "reason": "Added pale swoosh/sound lines beyond the requested painted notes."},
        ],
        "qa_artifacts_sha256": {"before-after.webp": file_digest(OUT / "before-after.webp")},
    }
    path = OUT / "provenance.json"
    path.write_text(json.dumps(payload, indent=2) + "\n")
    print(path)


if __name__ == "__main__":
    main()
