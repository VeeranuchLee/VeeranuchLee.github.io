#!/usr/bin/env python3
"""Write reproducible provenance hashes for the redraw27 accepted assets."""

import hashlib
import json
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "word-book" / "qa" / "redraw27-1007"
BASE = "dff11ae7e76b2f1adf4a8c7c7372369e2b25bfc0"
ATTEMPTS = {
    "apron.protective-clothing": 1, "digit.number-symbol": 1,
    "group.put-together": 1, "glasses.eyewear": 2, "librarian.occupation": 1,
    "like.enjoy": 1, "list.written-items": 1, "map.place-diagram": 1,
    "miss.feel-sad-without": 1, "music.organised-sound": 2,
    "now.at-this-time": 2, "ours.thing-belonging-to-us": 1,
    "partner.paired-person": 2, "picture.image": 1, "quiz.short-test": 1,
    "read.understand-written-words": 2, "sequence.ordered-series": 2,
    "seven.number": 3, "share.use-together": 1, "sorry.apology": 2,
    "stamp.postage-label": 1, "thousand.number": 1, "twenty.number": 2,
    "verb.word-class": 1, "useful.helpful-for-a-purpose": 1, "want.desire": 3,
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
        master = ROOT / "shared-data" / "dictionary" / "art" / "incoming" / "redraw27-1007" / "_filed" / f"{sense}.png"
        runtime = ROOT / "word-book" / "assets" / "words" / f"{sense}.webp"
        generated.append({
            "sense": sense,
            "accepted_attempt": attempt,
            "tool": "Codex built-in image generation/editing",
            "mode": "reference-based redraw of current card",
            "master": str(master.relative_to(ROOT)),
            "master_sha256": file_digest(master),
            "runtime": str(runtime.relative_to(ROOT)),
            "runtime_sha256": file_digest(runtime),
            "supersedes_runtime_sha256": old_digest(sense),
            "prompt_summary": "Preserve the card's characters, meaning, style and composition while turning the named flat object toward its character user, with exact required content and anatomically complete visible hands.",
            "qa": "PASS without caveat at master size and filed 480x360 runtime size; object orientation, meaning, identity, content, text where required, and all visible hands passed the redraw27 standard.",
        })
    rejected = [
        {"sense": "grammar.language-rules", "attempts": [1, 2, 3], "result": "NOT FIXED", "reason": "Every render retained a fused, incomplete or otherwise non-five-digit pointing hand; original runtime left untouched."},
        {"sense": "glasses.eyewear", "attempt": 1, "reason": "Reader/book staging did not pass without caveat."},
        {"sense": "music.organised-sound", "attempt": 1, "reason": "Added an unrequested ray-stroked sun to the drawing."},
        {"sense": "now.at-this-time", "attempt": 1, "reason": "Button-moving hand was incomplete."},
        {"sense": "partner.paired-person", "attempt": 1, "reason": "Pointing hand was incomplete."},
        {"sense": "read.understand-written-words", "attempt": 1, "reason": "Dragon illustration was too large and changed the card emphasis."},
        {"sense": "sequence.ordered-series", "attempt": 1, "reason": "Pointing hand was incomplete."},
        {"sense": "seven.number", "attempts": [1, 2], "reason": "Pointing hand remained incomplete."},
        {"sense": "sorry.apology", "attempt": 1, "reason": "Added an unrequested ray-stroked sun to the picture."},
        {"sense": "twenty.number", "attempt": 1, "reason": "Showed 24 cards in a 4x6 layout and incomplete hands."},
        {"sense": "want.desire", "attempt": 1, "reason": "Child's pointing fingers collapsed into an indistinct shape."},
        {"sense": "want.desire", "attempt": 2, "reason": "Child and adult hands had incomplete digit counts."},
    ]
    sheets = {}
    for name in ["before-after.webp", "before-after-2.webp", "before-after-3.webp"]:
        path = OUT / name
        sheets[name] = file_digest(path)
    payload = {
        "date": "2026-10-08",
        "task": "coordination/tasks/2026-10-07-2228-codex-wordbook-redraw27.md",
        "base_commit": BASE,
        "generated_outputs": generated,
        "not_fixed": ["grammar.language-rules"],
        "rejected_attempts": rejected,
        "qa_artifacts_sha256": sheets,
    }
    (OUT / "provenance.json").write_text(json.dumps(payload, indent=2) + "\n")
    print(OUT / "provenance.json")


if __name__ == "__main__":
    main()
