#!/usr/bin/env python3
import io, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "word-book/qa/art-fixes-1009"
BASE = "1e67f9c7ca7c61936bece1de8638a0a034c201f5"
PARTNER_BEFORE = "ed6caa903"
SENSES = ["opinion.personal-view","partner.paired-person","planet.space-world","real.not-imaginary","sharp.cutting-edge","sleepy.ready-for-sleep","snowflake.snow-crystal","storybook.story-collection"]
FONT = "/System/Library/Fonts/Supplemental/Arial.ttf"

def old(s):
    rev = PARTNER_BEFORE if s == "partner.paired-person" else BASE
    raw = subprocess.check_output(["git","show",f"{rev}:word-book/assets/words/{s}.webp"], cwd=ROOT)
    return Image.open(io.BytesIO(raw)).convert("RGB")

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sheet=Image.new("RGB",(1000,3180),"white"); d=ImageDraw.Draw(sheet); f=ImageFont.truetype(FONT,19); h=ImageFont.truetype(FONT,24)
    d.text((10,8),"BEFORE",fill="#202631",font=h); d.text((510,8),"AFTER",fill="#202631",font=h)
    for i,s in enumerate(SENSES):
        y=50+i*390; d.text((10,y),f"{s} — PASS",fill="#202631",font=f)
        sheet.paste(old(s),(10,y+28)); sheet.paste(Image.open(ROOT/f"word-book/assets/words/{s}.webp").convert("RGB"),(510,y+28))
    sheet.save(OUT/"before-after.webp","WEBP",quality=90,method=6)

if __name__ == "__main__": main()
