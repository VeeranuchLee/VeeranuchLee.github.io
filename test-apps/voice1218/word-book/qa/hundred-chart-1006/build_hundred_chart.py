#!/usr/bin/env python3
"""Build the `hundred.number` master with an exact, numbered 10 x 10 chart.

The reference-edited 4:3 scene keeps both complete pointing hands outside the board
face, touching only its wooden side edges.  This script normalises that scene to
1440 x 1080 and deterministically paints the 100-cell chart into the blank interior.
The high-resolution PNG is then filed through the normal dictionary intake, which
makes the runtime WebP.
"""

from pathlib import Path
import random

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "shared-data/dictionary/art/incoming/hundred-hand-1006/hand-corrected-source.png"
OUT = ROOT / "shared-data/dictionary/art/incoming/hundred-1006/hundred.number.png"
SCALE = 3
ROWS = 10
COLS = 10

# Inner face of the existing framed chart, measured on the 480 x 360 runtime card.
LEFT, TOP, RIGHT, BOTTOM = (110, 31, 371, 291)
PALETTE = (
    (250, 216, 104),  # butter yellow
    (128, 194, 229),  # sky blue
    (241, 161, 181),  # rose pink
    (157, 207, 143),  # leaf green
)
INK = (66, 76, 91)
GRID = (250, 243, 220)
FONT = Path("/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf")


def cell_edges(start, end, count):
    """Integer boundaries with no gaps: exactly `count` cells cover start..end."""
    return [round((start + (end - start) * i / count) * SCALE) for i in range(count + 1)]


def main():
    source = Image.open(SOURCE).convert("RGB")
    if source.width * 3 != source.height * 4:
        raise SystemExit(f"expected an exact 4:3 scene source, got {source.size}")

    master = source.resize((1440, 1080), Image.Resampling.LANCZOS)
    overlay = Image.new("RGB", master.size)
    overlay.paste(master)
    draw = ImageDraw.Draw(overlay)
    xs = cell_edges(LEFT, RIGHT, COLS)
    ys = cell_edges(TOP, BOTTOM, ROWS)
    if len(xs) - 1 != 10 or len(ys) - 1 != 10:
        raise AssertionError("chart must be exactly 10 columns by 10 rows")

    rng = random.Random(100)
    font = ImageFont.truetype(str(FONT), 29)
    labels = []
    for row in range(ROWS):
        for col in range(COLS):
            number = row * COLS + col + 1
            labels.append(number)
            x0, x1 = xs[col], xs[col + 1]
            y0, y1 = ys[row], ys[row + 1]
            base = PALETTE[(row + col * 2) % len(PALETTE)]
            jitter = rng.choice((-3, -2, -1, 0, 1, 2, 3))
            fill = tuple(max(0, min(255, channel + jitter)) for channel in base)
            draw.rectangle((x0, y0, x1, y1), fill=fill)

            # Sparse low-contrast strokes provide a slight hand-painted surface without
            # disturbing the deterministic grid or the digits.
            for _ in range(3):
                yy = rng.randint(y0 + 3, y1 - 3)
                alpha_colour = tuple(max(0, channel - 5) for channel in fill)
                draw.line((x0 + 3, yy, x1 - 3, yy + rng.choice((-1, 0, 1))),
                          fill=alpha_colour, width=1)

            text = str(number)
            box = draw.textbbox((0, 0), text, font=font, stroke_width=1)
            tw, th = box[2] - box[0], box[3] - box[1]
            tx = x0 + (x1 - x0 - tw) / 2
            ty = y0 + (y1 - y0 - th) / 2 - box[1]
            draw.text((tx, ty), text, font=font, fill=INK,
                      stroke_width=1, stroke_fill=(255, 251, 235))

    if labels != list(range(1, 101)):
        raise AssertionError("labels are not exactly 1..100 in row-major order")

    # One continuous set of 11 vertical and 11 horizontal boundaries proves the
    # finished chart geometry: 10 x 10 = 100 closed cells.
    for x in xs:
        draw.line((x, ys[0], x, ys[-1]), fill=GRID, width=3)
    for y in ys:
        draw.line((xs[0], y, xs[-1], y), fill=GRID, width=3)
    draw.rectangle((xs[0], ys[0], xs[-1], ys[-1]), outline=(143, 85, 48), width=3)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    overlay.save(OUT, "PNG", optimize=True)
    print(f"wrote {OUT.relative_to(ROOT)}")
    print("geometry: 10 columns x 10 rows = 100 squares")
    print("labels: 1..100, row-major sequence verified before save")
    print("hands: outside chart face; no hand pixels are composited into any cell")


if __name__ == "__main__":
    main()
