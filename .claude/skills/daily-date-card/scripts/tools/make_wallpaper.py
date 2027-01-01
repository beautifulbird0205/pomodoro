#!/usr/bin/env python3
"""Make an iPhone lock-screen wallpaper from the rendered date card.

    python3 -I tools/make_wallpaper.py [today.png] [wallpaper.png]

The card is placed below the iOS lock-screen clock and above the
flashlight/camera buttons, on the card's own page background, so nothing is
covered or cropped. Default canvas 1125x2436 (the user's iPhone screenshot
size, 2027-01-02). Override with WALL_W / WALL_H env vars for other phones.
No EXIF date is stamped, so it does not sit next to the 04:30 card in Photos.
"""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'today.png')
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'wallpaper.png')
W = int(os.environ.get('WALL_W', 1125)); H = int(os.environ.get('WALL_H', 2436))

# Safe band, as fractions of screen height, measured on the user's screenshot:
# clock (date + time) ends ~24.5%, the lock-screen buttons start ~86.5%.
TOP, BOTTOM, SIDE = 0.262, 0.845, 0.055

# Page background: same vertical gradient as the card's .stage (#0E1016 -> #090B0E).
bg = Image.new('RGB', (W, H))
c0, c1 = (0x0E, 0x10, 0x16), (0x09, 0x0B, 0x0E)
px = bg.load()
for y in range(H):
    t = y / (H - 1)
    col = tuple(round(a + (b - a) * t) for a, b in zip(c0, c1))
    for x in range(W):
        px[x, y] = col

card = Image.open(src).convert('RGBA')
# The card PNG includes a thin page margin and rounded corners drawn on the
# page colour, so it blends into the same background.
box_w = W * (1 - 2 * SIDE); box_h = H * (BOTTOM - TOP)
s = min(box_w / card.width, box_h / card.height)
cw, ch = round(card.width * s), round(card.height * s)
card = card.resize((cw, ch), Image.LANCZOS)
x = (W - cw) // 2
y = round(H * TOP + (box_h - ch) / 2)
bg.paste(card, (x, y), card)
bg.save(out)
print(f'Wrote {out} ({W}x{H}, card {cw}x{ch} at y={y}..{y + ch})')
