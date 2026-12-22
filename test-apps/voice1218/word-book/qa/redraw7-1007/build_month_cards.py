#!/usr/bin/env python3
"""Rebuild March and May from the corrected shared month-strip tiles.

The source cards are tracked runtime art. June supplies eleven unhighlighted tiles;
April supplies June's small tile. The output is a deterministic 1440x1080 intake
master with twelve panels in the established order and one enlarged gold-framed
panel.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[3]
WORDS = ROOT / "word-book" / "assets" / "words"
OUT = ROOT / "shared-data" / "dictionary" / "art" / "incoming" / "redraw7-1007"

# Boxes are measured from the accepted 480x360 June strip. June itself is taken
# from the accepted April strip because it is the only enlarged tile in June.
JUNE_BOXES = {
    1: (3, 140, 36, 215),
    2: (37, 140, 69, 215),
    3: (70, 140, 102, 215),
    4: (103, 140, 139, 215),
    5: (140, 140, 177, 215),
    7: (246, 140, 278, 215),
    8: (279, 140, 313, 215),
    9: (314, 140, 357, 215),
    10: (359, 140, 394, 215),
    11: (396, 140, 436, 215),
    12: (438, 140, 478, 215),
}
APRIL_JUNE_BOX = (209, 140, 242, 215)


def load_tiles():
    june = Image.open(WORDS / "june.month.webp").convert("RGB")
    april = Image.open(WORDS / "april.month.webp").convert("RGB")
    tiles = {}
    for month, box in JUNE_BOXES.items():
        tiles[month] = june.crop(box).resize((34, 75), Image.Resampling.LANCZOS)
    tiles[6] = april.crop(APRIL_JUNE_BOX).resize((34, 75), Image.Resampling.LANCZOS)
    assert sorted(tiles) == list(range(1, 13))
    return tiles


def build(highlight):
    tiles = load_tiles()
    small_w, small_h = 34, 75
    large_w, large_h = 68, 100
    gap = 3
    total_w = 11 * small_w + large_w + 11 * gap
    start_x = (480 - total_w) // 2
    background = Image.new("RGB", (480, 360), (250, 249, 239))

    x = start_x
    for month in range(1, 13):
        if month == highlight:
            tile = tiles[month].resize((large_w, large_h), Image.Resampling.LANCZOS)
            y = (360 - large_h) // 2

            glow = Image.new("RGBA", background.size, (0, 0, 0, 0))
            gd = ImageDraw.Draw(glow)
            gd.rounded_rectangle(
                (x - 7, y - 7, x + large_w + 6, y + large_h + 6),
                radius=10,
                fill=(255, 216, 69, 105),
            )
            glow = glow.filter(ImageFilter.GaussianBlur(7))
            background = Image.alpha_composite(background.convert("RGBA"), glow).convert("RGB")
            background.paste(tile, (x, y))
            d = ImageDraw.Draw(background)
            d.rounded_rectangle(
                (x - 2, y - 2, x + large_w + 1, y + large_h + 1),
                radius=5,
                outline=(221, 166, 47),
                width=3,
            )
            x += large_w + gap
        else:
            y = (360 - small_h) // 2
            background.paste(tiles[month], (x, y))
            x += small_w + gap

    assert x - gap == start_x + total_w
    return background.resize((1440, 1080), Image.Resampling.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, index in (("march.month.png", 3), ("may.month.png", 5)):
        build(index).save(OUT / name, optimize=True)
        print(OUT / name)


if __name__ == "__main__":
    main()
