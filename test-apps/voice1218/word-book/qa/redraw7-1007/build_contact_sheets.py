#!/usr/bin/env python3
"""Build the tracked visual evidence for the seven-card redraw."""

import io
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "word-book" / "qa" / "redraw7-1007"
BASE = "56a79449d16a5d96dd3a4ba6ffa90085aa178a9c"
SENSES = [
    "mistake.error",
    "marker.writing-tool",
    "match.find-a-pair",
    "maths.school-subject",
    "material.substance",
    "march.month",
    "may.month",
]
MONTHS = [
    "january", "february", "march", "april", "may", "june",
    "july", "august", "september", "october", "november", "december",
]
FONT_PATH = "/System/Library/Fonts/Supplemental/Arial.ttf"


def font(size):
    return ImageFont.truetype(FONT_PATH, size)


def base_image(sense):
    path = f"word-book/assets/words/{sense}.webp"
    raw = subprocess.check_output(["git", "show", f"{BASE}:{path}"], cwd=ROOT)
    return Image.open(io.BytesIO(raw)).convert("RGB")


def current_image(sense):
    return Image.open(ROOT / "word-book" / "assets" / "words" / f"{sense}.webp").convert("RGB")


def build_before_after():
    sheet = Image.new("RGB", (1000, 2780), "white")
    d = ImageDraw.Draw(sheet)
    d.text((10, 8), "BEFORE", fill="#202631", font=font(24))
    d.text((510, 8), "AFTER", fill="#202631", font=font(24))
    for row, sense in enumerate(SENSES):
        y = 50 + row * 390
        d.text((10, y), sense, fill="#202631", font=font(20))
        sheet.paste(base_image(sense), (10, y + 28))
        sheet.paste(current_image(sense), (510, y + 28))
    sheet.save(OUT / "before-after.webp", format="WEBP", quality=90, method=6)


def build_months():
    sheet = Image.new("RGB", (960, 1080), "white")
    d = ImageDraw.Draw(sheet)
    for i, month in enumerate(MONTHS):
        x = (i % 3) * 320
        y = (i // 3) * 270
        d.text((x + 8, y + 4), month, fill="#202631", font=font(18))
        card = current_image(f"{month}.month").resize((320, 240), Image.Resampling.LANCZOS)
        sheet.paste(card, (x, y + 30))
    sheet.save(OUT / "months-contact.webp", format="WEBP", quality=92, method=6)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    build_before_after()
    build_months()
    print(OUT / "before-after.webp")
    print(OUT / "months-contact.webp")


if __name__ == "__main__":
    main()
