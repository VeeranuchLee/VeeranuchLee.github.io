#!/usr/bin/env python3
"""Build the six-card before/after review sheet."""

import io
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "word-book" / "qa" / "art-fixes-1008b"
BASE = "300e9670a"
SENSES = [
    "glasses.eyewear",
    "sequence.ordered-series",
    "seven.number",
    "verb.word-class",
    "useful.helpful-for-a-purpose",
    "news.reports-of-events",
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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sheet = Image.new("RGB", (1000, 2400), "white")
    draw = ImageDraw.Draw(sheet)
    draw.text((10, 8), "BEFORE", fill="#202631", font=font(24))
    draw.text((510, 8), "AFTER", fill="#202631", font=font(24))
    for row, sense in enumerate(SENSES):
        y = 50 + row * 390
        draw.text((10, y), f"{sense} — PASS", fill="#202631", font=font(19))
        sheet.paste(base_image(sense), (10, y + 28))
        sheet.paste(current_image(sense), (510, y + 28))
    path = OUT / "before-after.webp"
    sheet.save(path, format="WEBP", quality=90, method=6)
    print(path)


if __name__ == "__main__":
    main()
