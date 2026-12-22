#!/usr/bin/env python3
"""Build Planets runtime art and the required fixed-size QA surfaces."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
MASTERS = ROOT / "art/masters/planets"
RUNTIME = ROOT / "art/runtime/planets"
PIECES = RUNTIME / "pieces"
QA = Path(__file__).resolve().parent
UNICORN = ROOT / "art/runtime/princess-unicorn/pieces"

HEIGHTS = {"king": .88, "queen": .84, "bishop": .78, "knight": .75, "rook": .70, "pawn": .58}
ORDER = ["rook", "knight", "bishop", "queen", "king", "bishop", "knight", "rook"]


def alpha_crop(im):
    im = im.convert("RGBA")
    alpha = im.getchannel("A").point(lambda value: 255 if value >= 8 else 0)
    box = alpha.getbbox()
    if not box:
        raise ValueError("master has no visible pixels")
    return im.crop(box)


def normalized_piece(path, piece):
    source = alpha_crop(Image.open(path))
    target_h = round(160 * HEIGHTS[piece])
    target_w = min(154, round(source.width * target_h / source.height))
    source.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (160, 160))
    out.alpha_composite(source, ((160 - source.width) // 2, 160 - source.height))
    return out


def checker(size, cell=16):
    out = Image.new("RGB", size, "#dadada")
    draw = ImageDraw.Draw(out)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            if (x // cell + y // cell) % 2:
                draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill="#f5f5f5")
    return out


def place_piece(canvas, piece, x, y, square):
    art = piece.resize((square, square), Image.Resampling.LANCZOS)
    canvas.alpha_composite(art, (round(x), round(y)))


def board_position(bottom_dir, top_dir, output):
    canvas = Image.new("RGBA", (1024, 768), "#18243d")
    board = Image.open(RUNTIME / "board.webp").convert("RGBA").resize((704, 704), Image.Resampling.LANCZOS)
    bx, by = 160, 32
    canvas.alpha_composite(board, (bx, by))
    # The generated board's playable grid occupies 77.6% of its square canvas.
    gx = bx + 0.112 * 704
    gy = by + 0.112 * 704
    square = (0.776 * 704) / 8
    for file_dir, side, ranks in ((top_dir, "dusk", (0, 1)), (bottom_dir, "dawn", (7, 6))):
        for col, kind in enumerate(ORDER):
            art = Image.open(file_dir / f"{side}-{kind}.webp").convert("RGBA")
            place_piece(canvas, art, gx + col * square, gy + ranks[0] * square, round(square))
        pawn = Image.open(file_dir / f"{side}-pawn.webp").convert("RGBA")
        for col in range(8):
            place_piece(canvas, pawn, gx + col * square, gy + ranks[1] * square, round(square))
    canvas.convert("RGB").save(output)


def silhouette_plate():
    square = 60
    # Preserve the painted values: this plate must test both blurred chess
    # recognition and the Dawn/Dusk lightness split. Flattening every alpha
    # mask to black proves only contour and hides a side-contrast failure.
    out = Image.new("RGBA", (8 * square, 4 * square), (205, 205, 205, 255))
    for row, side in enumerate(("dusk", "dusk", "dawn", "dawn")):
        pieces = ORDER if row in (0, 3) else ["pawn"] * 8
        for col, kind in enumerate(pieces):
            src = Image.open(PIECES / f"{side}-{kind}.webp").convert("RGBA").resize((square, square), Image.Resampling.LANCZOS)
            out.alpha_composite(src, (col * square, row * square))
    ImageOps.grayscale(out.convert("RGB")).filter(ImageFilter.GaussianBlur(1.2)).save(
        QA / "board-silhouette-60px-greyscale-blur.png"
    )


def piece_row():
    kinds = ["king", "queen", "bishop", "knight", "rook", "pawn"]
    out = Image.new("RGBA", (80 * 6, 80 * 2), "#d7d7d7")
    for row, side in enumerate(("dawn", "dusk")):
        for col, kind in enumerate(kinds):
            art = Image.open(PIECES / f"{side}-{kind}.webp").convert("RGBA").resize((80, 80), Image.Resampling.LANCZOS)
            out.alpha_composite(art, (col * 80, row * 80))
    out.convert("RGB").save(QA / "piece-row-80px.png")


def contact_sheet():
    names = [f"{side}-{kind}" for side in ("dawn", "dusk") for kind in ("king", "queen", "bishop", "knight", "rook", "pawn")]
    cell_w, cell_h = 220, 238
    out = Image.new("RGB", (cell_w * 6, cell_h * 2), "#50545c")
    draw = ImageDraw.Draw(out)
    for i, name in enumerate(names):
        x, y = (i % 6) * cell_w, (i // 6) * cell_h
        bg = checker((200, 200))
        art = Image.open(PIECES / f"{name}.webp").convert("RGBA").resize((200, 200), Image.Resampling.LANCZOS)
        bg.paste(art, (0, 0), art)
        out.paste(bg, (x + 10, y + 4))
        draw.text((x + 10, y + 210), name, fill="white")
    out.save(QA / "contact-sheet.png")


def story_review():
    """Place the 4:3 story runtime beside the six approved Dawn identities."""
    story = Image.open(RUNTIME / "story.webp").convert("RGB")
    out = Image.new("RGB", (2000, 900), "#343b49")
    out.paste(story, (0, 0))
    kinds = ["king", "queen", "bishop", "knight", "rook", "pawn"]
    cell_w, cell_h = 800 // 3, 450
    draw = ImageDraw.Draw(out)
    for i, kind in enumerate(kinds):
        x = 1200 + (i % 3) * cell_w
        y = (i // 3) * cell_h
        bg = checker((cell_w - 12, 380), cell=20)
        art = Image.open(PIECES / f"dawn-{kind}.webp").convert("RGBA")
        art.thumbnail((cell_w - 24, 350), Image.Resampling.LANCZOS)
        bg.paste(art, ((bg.width - art.width) // 2, bg.height - art.height), art)
        out.paste(bg, (x + 6, y + 6))
        draw.text((x + 12, y + 402), f"dawn-{kind}", fill="white")
    out.save(QA / "story-review.jpg", quality=90, optimize=True)


def main():
    PIECES.mkdir(parents=True, exist_ok=True)
    for side in ("dawn", "dusk"):
        for kind in HEIGHTS:
            out = normalized_piece(MASTERS / f"{side}-{kind}.png", kind)
            out.save(PIECES / f"{side}-{kind}.webp", format="WEBP", lossless=True, method=6)
    Image.open(MASTERS / "board.png").convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS).save(
        RUNTIME / "board.webp", format="WEBP", quality=94, method=6
    )
    Image.open(MASTERS / "picker-card.png").convert("RGB").resize((480, 640), Image.Resampling.LANCZOS).save(
        RUNTIME / "picker-card.webp", format="WEBP", quality=94, method=6
    )
    Image.open(MASTERS / "story.png").convert("RGB").resize((1200, 900), Image.Resampling.LANCZOS).save(
        RUNTIME / "story.webp", format="WEBP", quality=85, method=6
    )
    contact_sheet()
    story_review()
    piece_row()
    silhouette_plate()
    board_position(PIECES, PIECES, QA / "starting-position-planets-dawn-vs-planets-dusk-1024x768.png")
    board_position(UNICORN, PIECES, QA / "starting-position-unicorn-dawn-vs-planets-dusk-1024x768.png")


if __name__ == "__main__":
    main()
