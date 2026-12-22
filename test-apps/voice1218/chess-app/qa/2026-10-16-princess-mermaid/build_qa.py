#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
import json

ROOT = Path(__file__).resolve().parents[3]
GEN = Path('/Users/veeranuchleelalai/.codex/generated_images/01a144fa-8632-7012-bb25-11139bf8dafc')
MASTER = ROOT / 'chess-app/art/masters/princess-mermaid'
RUNTIME = ROOT / 'chess-app/art/runtime/princess-mermaid'
QA = ROOT / 'chess-app/qa/2026-10-16-princess-mermaid'
UNICORN = ROOT / 'chess-app/art/runtime/princess-unicorn'

SOURCES = {
    'king': 'exec-f22eab82-ba37-48d8-8e1b-dbafe5f2dd2c.png',
    'queen': 'exec-b4b828fa-3f37-4c85-b3d1-07480bdeba28.png',
    'bishop': 'exec-2f00963d-4788-4836-82ca-4710fdc33c6b.png',
    'knight': 'exec-48153029-a05c-4eff-8d30-1fc5dc140f59.png',
    'rook': 'exec-a8c374a1-721f-4757-b250-9934d8a31530.png',
    'pawn': 'exec-d0fa7851-7690-4190-bd5e-65f14d6a515e.png',
}
HEIGHTS = {'king': .88, 'queen': .84, 'bishop': .78, 'knight': .75, 'rook': .70, 'pawn': .58}
ORDER = ['king', 'queen', 'bishop', 'knight', 'rook', 'pawn']
PROMPTS = {
    'king': 'King Maris Tidekeeper; tallest and broadest stepped column; oversized shell crown with isolated star finial; paired Dawn/Dusk Coral Court palettes; front three-quarter painterly miniature.',
    'queen': 'Queen Nerina Pearlheart; wide many-point coral coronet, pinched waist and bell/trumpet flare; paired Dawn/Dusk Coral Court palettes; front three-quarter painterly miniature.',
    'bishop': 'Bishop Coralie; clearly shorter slim tapered body and extremely tall coral teardrop mitre with large diagonal notch; paired Dawn/Dusk palettes.',
    'knight': 'Ripple; friendly true seahorse, side-facing long snout, fin crown, S neck and curled tail; no horn or terrestrial horse body; paired Dawn/Dusk palettes.',
    'rook': 'Shellwatch Tower; broad squat conch tower with deep square battlements and shell relief; paired Dawn/Dusk palettes.',
    'pawn': 'Bubble Page; smallest compact helper with dominant round pearl/bubble head and one held pearl; paired Dawn/Dusk palettes.',
}

def alpha_bbox(im):
    return im.getchannel('A').getbbox()

def split_pair(path):
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    halves = [im.crop((0, 0, w//2, h)), im.crop((w//2, 0, w, h))]
    out = []
    for half in halves:
        box = alpha_bbox(half)
        if not box:
            raise ValueError(f'no alpha subject in {path}')
        out.append(half.crop(box))
    return out

def contain_rgba(im, size, occupied_height=None):
    canvas = Image.new('RGBA', (size, size), (0,0,0,0))
    if occupied_height is None:
        max_w = max_h = int(size * .94)
    else:
        max_h = int(size * occupied_height)
        max_w = int(size * .94)
    scale = min(max_w/im.width, max_h/im.height)
    new = im.resize((max(1, round(im.width*scale)), max(1, round(im.height*scale))), Image.Resampling.LANCZOS)
    x = (size-new.width)//2
    y = size-new.height if occupied_height is not None else (size-new.height)//2
    canvas.alpha_composite(new, (x,y))
    return canvas

def save_assets():
    (MASTER/'pieces').mkdir(parents=True, exist_ok=True)
    (RUNTIME/'pieces').mkdir(parents=True, exist_ok=True)
    for kind in ORDER:
        left, right = split_pair(GEN/SOURCES[kind])
        for side, subject in [('dawn', left), ('dusk', right)]:
            master = contain_rgba(subject, 1024)
            master.save(MASTER/'pieces'/f'{side}-{kind}.png', optimize=True)
            runtime = contain_rgba(subject, 160, HEIGHTS[kind])
            runtime.save(RUNTIME/'pieces'/f'{side}-{kind}.webp', lossless=True, method=6)

    board = Image.open(GEN/'exec-91a6747e-906b-4389-8fb4-f52b3d76f656.png').convert('RGB')
    board.resize((2048,2048), Image.Resampling.LANCZOS).save(MASTER/'board.png', optimize=True)
    board.resize((1024,1024), Image.Resampling.LANCZOS).save(RUNTIME/'board.webp', quality=92, method=6)
    card = Image.open(GEN/'exec-6ff220f2-335e-4459-875e-5cb8c122203f.png').convert('RGB')
    card.resize((1536,2048), Image.Resampling.LANCZOS).save(MASTER/'picker-card.png', optimize=True)
    card.resize((480,640), Image.Resampling.LANCZOS).save(RUNTIME/'picker-card.webp', quality=92, method=6)

def piece(path, square):
    im = Image.open(path).convert('RGBA')
    return im.resize((square,square), Image.Resampling.LANCZOS)

def board_grid_box(board_size):
    # Generated board's playable grid occupies approximately x/y 108..1147 of 1254.
    a = round(board_size * 108/1254)
    b = round(board_size * 1147/1254)
    return a, a, b, b

def place_start(canvas, board_xy, board_size, top_dir, bottom_dir):
    gx0, gy0, gx1, gy1 = board_grid_box(board_size)
    sq = (gx1-gx0)/8
    ranks = ['rook','knight','bishop','queen','king','bishop','knight','rook']
    for row, base, side_dir in [(0, ranks, top_dir), (1, ['pawn']*8, top_dir), (6, ['pawn']*8, bottom_dir), (7, ranks, bottom_dir)]:
        for col, kind in enumerate(base):
            p = piece(side_dir/'pieces'/f'{"dusk" if row < 2 else "dawn"}-{kind}.webp', round(sq))
            x = board_xy[0] + gx0 + round(col*sq + (sq-p.width)/2)
            y = board_xy[1] + gy0 + round(row*sq + (sq-p.height)/2)
            canvas.alpha_composite(p, (x,y))

def full_board(name, top_dir, bottom_dir, title):
    c = Image.new('RGBA',(1024,768),(239,246,248,255))
    board_size=704; bx=28; by=32
    b=Image.open(RUNTIME/'board.webp').convert('RGBA').resize((board_size,board_size),Image.Resampling.LANCZOS)
    c.alpha_composite(b,(bx,by))
    d=ImageDraw.Draw(c)
    d.rounded_rectangle((752,40,1004,728), radius=26, fill=(255,250,244,255), outline=(55,112,122,255), width=3)
    d.text((778,80),title,fill=(28,54,69,255))
    d.text((778,128),'1024 × 768',fill=(70,90,98,255))
    d.text((778,180),'Dusk at top',fill=(32,58,72,255))
    d.text((778,214),'Dawn at bottom',fill=(32,58,72,255))
    place_start(c,(bx,by),board_size,top_dir,bottom_dir)
    c.convert('RGB').save(QA/name,optimize=True)

def silhouette_board():
    sq=60
    c=Image.new('L',(8*sq,8*sq),225)
    d=ImageDraw.Draw(c)
    for y in range(8):
        for x in range(8): d.rectangle((x*sq,y*sq,(x+1)*sq-1,(y+1)*sq-1),fill=205 if (x+y)%2 else 238)
    ranks=['rook','knight','bishop','queen','king','bishop','knight','rook']
    for row,kinds,side in [(0,ranks,'dusk'),(1,['pawn']*8,'dusk'),(6,['pawn']*8,'dawn'),(7,ranks,'dawn')]:
        for col,kind in enumerate(kinds):
            im=piece(RUNTIME/'pieces'/f'{side}-{kind}.webp',sq)
            a=im.getchannel('A')
            sil=Image.new('L',(sq,sq),35 if side=='dusk' else 85)
            c.paste(sil,(col*sq,row*sq),a)
    c.filter(ImageFilter.GaussianBlur(1.2)).save(QA/'board-silhouette-60px-greyscale-blur.png')

def piece_row():
    c=Image.new('RGBA',(6*80,2*80),(248,244,250,255))
    for r,side in enumerate(('dawn','dusk')):
        for col,kind in enumerate(ORDER): c.alpha_composite(piece(RUNTIME/'pieces'/f'{side}-{kind}.webp',80),(col*80,r*80))
    c.convert('RGB').save(QA/'piece-row-80px.png')

def contact_sheet():
    cell=220
    c=Image.new('RGBA',(6*cell,2*cell+70),(246,241,249,255))
    d=ImageDraw.Draw(c)
    d.text((24,18),'KINGDOM CHESS — PRINCESS MERMAID — 160 px runtime + 80 px check',fill=(45,32,63,255))
    for r,side in enumerate(('dawn','dusk')):
        for col,kind in enumerate(ORDER):
            x=col*cell; y=70+r*cell
            d.rectangle((x+10,y+8,x+cell-10,y+cell-8),fill=(255,255,255,255))
            im=piece(RUNTIME/'pieces'/f'{side}-{kind}.webp',160)
            c.alpha_composite(im,(x+30,y+12))
            d.text((x+72,y+180),f'{side.upper()} {kind.upper()}',fill=(45,32,63,255))
    c.convert('RGB').save(QA/'contact-sheet.png')

def provenance():
    entries=[]
    for kind in ORDER:
        for side in ('dawn','dusk'):
            entries.append({'file':f'pieces/{side}-{kind}.webp','master':f'../../masters/princess-mermaid/pieces/{side}-{kind}.png','tool':'OpenAI Codex built-in image generation','date':'2026-10-16','prompt':PROMPTS[kind]})
    entries += [
      {'file':'board.webp','master':'../../masters/princess-mermaid/board.png','tool':'OpenAI Codex built-in image generation','date':'2026-10-16','prompt':'Exact top-down 8x8 Coral Court board; pale sand and sea-glass squares; scalloped shell border, pearl/brass trim, calm wave corners; no text or pieces.'},
      {'file':'picker-card.webp','master':'../../masters/princess-mermaid/picker-card.png','tool':'OpenAI Codex built-in image generation','date':'2026-10-16','prompt':'Portrait Coral Court kingdom card: Nerina, Maris, Bubble Pages, Ripple and luminous lagoon palace; friendly premium storybook composition; no text.'}
    ]
    (RUNTIME/'provenance.json').write_text(json.dumps({'kingdom':'princess-mermaid','generated':'2026-10-16','entries':entries},indent=2)+'\n')

if __name__=='__main__':
    QA.mkdir(parents=True,exist_ok=True)
    save_assets(); provenance(); contact_sheet(); piece_row(); silhouette_board()
    full_board('starting-position-1024x768.png',RUNTIME,RUNTIME,'CORAL COURT')
    full_board('versus-princess-unicorn-1024x768.png',RUNTIME,UNICORN,'UNICORN vs MERMAID')
