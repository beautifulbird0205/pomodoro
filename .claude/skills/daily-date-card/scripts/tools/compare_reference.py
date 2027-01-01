#!/usr/bin/env python3
"""Render every reference date with its original content and diff against
reference/<date>.png. Run after ANY change to template.html.

    python3 -I tools/compare_reference.py

Writes side-by-side images to /tmp/datecard-compare/sbs_<date>.png
(left = reference, right = new render). Healthy output: mean diff ~2-3 and
the same diff bands for every date (anti-aliasing at text edges only).
quote.json / history.json are backed up and restored.
"""
import json, os, shutil, subprocess, sys
from PIL import Image, ImageChops

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = '/tmp/datecard-compare'
os.makedirs(OUT, exist_ok=True)
cases = json.load(open(os.path.join(HERE, 'reference', 'cases.json')))

backup = {}
for f in ('quote.json', 'history.json'):
    p = os.path.join(HERE, f)
    if os.path.exists(p):
        backup[f] = open(p, encoding='utf-8').read()
try:
    for date, c in cases.items():
        json.dump({"text": c['q'], "author": ""}, open(os.path.join(HERE, 'quote.json'), 'w'), ensure_ascii=False)
        json.dump([{"year": y, "text": t} for y, t in c['h']], open(os.path.join(HERE, 'history.json'), 'w'), ensure_ascii=False)
        new = os.path.join(OUT, f'new_{date}.png')
        subprocess.run(['node', 'daily-calendar.js', 'history.json', new], cwd=HERE, check=True,
                       env=dict(os.environ, TARGET_DATE=date, CARD_LAYOUT='classic'), capture_output=True)
        a = Image.open(os.path.join(HERE, 'reference', f'{date}.png')).convert('RGB')
        b = Image.open(new).convert('RGB')
        d = ImageChops.difference(a, b).convert('L')
        h = d.histogram(); n = sum(h)
        px = d.load()
        rows = [y for y in range(0, a.size[1], 2) if sum(1 for x in range(0, a.size[0], 2) if px[x, y] > 60) > 3]
        bands = []
        for y in rows:
            if bands and y - bands[-1][1] <= 6: bands[-1][1] = y
            else: bands.append([y, y])
        print(date, 'size', b.size, 'mean %.2f' % (sum(i * v for i, v in enumerate(h)) / n), 'diff bands', bands)
        sb = Image.new('RGB', (a.size[0] * 2 + 20, a.size[1]), 'white')
        sb.paste(a, (0, 0)); sb.paste(b, (a.size[0] + 20, 0))
        sb.save(os.path.join(OUT, f'sbs_{date}.png'))
finally:
    for f in ('quote.json', 'history.json'):
        p = os.path.join(HERE, f)
        if f in backup: open(p, 'w', encoding='utf-8').write(backup[f])
        elif os.path.exists(p): os.remove(p)
