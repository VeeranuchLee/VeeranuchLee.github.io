#!/usr/bin/env python3
"""Verify the filed runtime geometry and write the human-readable QA crop."""

from pathlib import Path
import shutil

from PIL import Image


ROOT = Path(__file__).resolve().parents[3]
RUNTIME = ROOT / "word-book/assets/words/hundred.number.webp"
MASTER = ROOT / "shared-data/dictionary/art/incoming/hundred-1006/_filed/hundred.number.png"
QA = ROOT / "word-book/qa/hundred-chart-1006"
LEFT, TOP, RIGHT, BOTTOM = (110, 31, 371, 291)


def edges(start, end, count):
    return [round(start + (end - start) * i / count) for i in range(count + 1)]


def main():
    im = Image.open(RUNTIME).convert("RGB")
    if im.size != (480, 360):
        raise AssertionError(f"unexpected runtime size: {im.size}")

    xs = edges(LEFT, RIGHT, 10)
    ys = edges(TOP, BOTTOM, 10)
    cells = [(row, col, row * 10 + col + 1,
              (xs[col], ys[row], xs[col + 1], ys[row + 1]))
             for row in range(10) for col in range(10)]
    if len(cells) != 100 or [cell[2] for cell in cells] != list(range(1, 101)):
        raise AssertionError("runtime audit map is not the exact row-major sequence 1..100")

    # Each final WebP cell must retain visible dark label pixels after the intake's
    # 480x360 resize and lossy WebP encode.  This catches a blank/erased label in the
    # filed asset; the enlarged crop remains the human check of the actual glyphs.
    blank = []
    for row, col, number, box in cells:
        cell = im.crop(box)
        ink_pixels = sum(1 for r, g, b in cell.getdata()
                         if r < 125 and g < 130 and b < 145 and max(r, g, b) - min(r, g, b) < 70)
        if ink_pixels < 3:
            blank.append(number)
    if blank:
        raise AssertionError(f"no readable label pixels survived in cells: {blank}")

    QA.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(RUNTIME, QA / "contact.webp")
    crop = im.crop((LEFT, TOP, RIGHT, BOTTOM))
    crop.resize((crop.width * 4, crop.height * 4), Image.Resampling.LANCZOS).save(
        QA / "chart-crop.webp", "WEBP", quality=95, method=6
    )

    master = Image.open(MASTER).convert("RGB")
    if master.size != (1440, 1080):
        raise AssertionError(f"unexpected master size: {master.size}")
    # Native-resolution evidence crops include each complete raised hand, wrist,
    # connected forearm, and the wooden edge its index fingertip touches.
    master.crop((245, 330, 350, 515)).save(QA / "boy-hand-fullsize.png", "PNG", optimize=True)
    master.crop((1090, 330, 1195, 515)).save(QA / "girl-hand-fullsize.png", "PNG", optimize=True)
    print("runtime: 480x360")
    print("geometry audit map: 10 columns x 10 rows = 100 squares")
    print("sequence audit map: 1..100 left-to-right, top-to-bottom")
    print("filed WebP: visible label-colour pixels present in every one of 100 cells")
    print("hands: native-resolution crops written for anatomy and frame-edge inspection")
    print("wrote word-book/qa/hundred-chart-1006/{contact.webp,chart-crop.webp,*-hand-fullsize.png}")


if __name__ == "__main__":
    main()
