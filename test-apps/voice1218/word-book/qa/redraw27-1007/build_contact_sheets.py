#!/usr/bin/env python3
"""Build paged before/after evidence for the 27-card orientation audit."""

import io
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "word-book" / "qa" / "redraw27-1007"
BASE = "dff11ae7e76b2f1adf4a8c7c7372369e2b25bfc0"
SENSES = [
    "apron.protective-clothing", "digit.number-symbol", "group.put-together",
    "grammar.language-rules", "glasses.eyewear", "librarian.occupation",
    "like.enjoy", "list.written-items", "map.place-diagram",
    "miss.feel-sad-without", "music.organised-sound", "now.at-this-time",
    "ours.thing-belonging-to-us", "partner.paired-person", "picture.image",
    "quiz.short-test", "read.understand-written-words", "sequence.ordered-series",
    "seven.number", "share.use-together", "sorry.apology", "stamp.postage-label",
    "thousand.number", "twenty.number", "verb.word-class",
    "useful.helpful-for-a-purpose", "want.desire",
]
FONT_PATH = "/System/Library/Fonts/Supplemental/Arial.ttf"


def font(size):
    return ImageFont.truetype(FONT_PATH, size)


def base_image(sense):
    path = f"word-book/assets/words/{sense}.webp"
    raw = subprocess.check_output(["git", "show", f"{BASE}:{path}"], cwd=ROOT)
    return Image.open(io.BytesIO(raw)).convert("RGB")


def current_image(sense):
    path = ROOT / "word-book" / "assets" / "words" / f"{sense}.webp"
    return Image.open(path).convert("RGB")


def build_page(page, senses):
    sheet = Image.new("RGB", (1000, 3560), "white")
    draw = ImageDraw.Draw(sheet)
    draw.text((10, 8), f"BEFORE — page {page}", fill="#202631", font=font(24))
    draw.text((510, 8), f"AFTER — page {page}", fill="#202631", font=font(24))
    for row, sense in enumerate(senses):
        y = 50 + row * 390
        verdict = "NOT FIXED" if sense == "grammar.language-rules" else "PASS"
        draw.text((10, y), f"{sense} — {verdict}", fill="#202631", font=font(19))
        sheet.paste(base_image(sense), (10, y + 28))
        sheet.paste(current_image(sense), (510, y + 28))
    name = "before-after.webp" if page == 1 else f"before-after-{page}.webp"
    sheet.save(OUT / name, format="WEBP", quality=90, method=6)
    print(OUT / name)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for offset in range(0, len(SENSES), 9):
        build_page(offset // 9 + 1, SENSES[offset:offset + 9])


if __name__ == "__main__":
    main()
