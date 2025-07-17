# -*- coding: utf-8 -*-
"""Renders the three composed title-screen PNGs (DECISIONS #14) into
public/decomp/em/title-rendered/<name>.png from the decomp's indexed PNGs:

  emerald_version.png  64x64   tiles in gbagfx metatile order (-mwidth 8 -mheight 4),
                               laid out 8 tiles per row
  press_start.png      128x24  first 48 tiles in gbagfx metatile order
                               (-mwidth 4 -mheight 1 -num_tiles 48), 16 tiles per row
  pokemon_logo.png     256x64  rows 0-7 of pokemon_logo.bin (32x32 one-byte tile
                               indices) over the 8bpp tile atlas pokemon_logo.png

Every pixel is the PNG palette colour at its index, alpha 255; index 0 is
transparent (0,0,0,0). The gbagfx flags come from pokeemerald src/graphics.c:1513,1515.

Usage: python scripts/extract-intro-rendered.py [--check]
  (no flag)  writes a file only when its decoded RGBA differs from the existing one
  --check    writes nothing; prints same/DIFFERS per file (exit 1 on any DIFFERS)
Reads from DECOMP_ROOT (default: refs/pokeemerald), graphics/title_screen/.
"""
import sys
from PIL import Image

from lib.decomp_root import decomp_root, PROJECT_ROOT

SRC = decomp_root() / 'graphics' / 'title_screen'
OUT = PROJECT_ROOT / 'public' / 'decomp' / 'em' / 'title-rendered'


def load_indexed(path):
    im = Image.open(path)
    if im.mode != 'P':
        raise SystemExit('not an indexed PNG: %s (%s)' % (path, im.mode))
    pal = im.getpalette()
    colors = [tuple(pal[i * 3:i * 3 + 3]) for i in range(len(pal) // 3)]
    return im.size, list(im.getdata()), colors


def tile_order(wt, ht, mw, mh, num):
    """gbagfx tile visiting order: metatile grid row by row, each metatile's
    tiles row by row, then truncated to num tiles."""
    order = []
    for my in range(ht // mh):
        for mx in range(wt // mw):
            for ty in range(mh):
                for tx in range(mw):
                    order.append((mx * mw + tx, my * mh + ty))
    return order[:num] if num else order


def pixel(colors, idx):
    return (0, 0, 0, 0) if idx == 0 else colors[idx] + (255,)


def render_tiles(name, mw, mh, num, out_cols):
    (w, h), data, colors = load_indexed(SRC / (name + '.png'))
    order = tile_order(w // 8, h // 8, mw, mh, num)
    rows = (len(order) + out_cols - 1) // out_cols
    out = Image.new('RGBA', (out_cols * 8, rows * 8))
    px = out.load()
    for n, (tx, ty) in enumerate(order):
        ox, oy = (n % out_cols) * 8, (n // out_cols) * 8
        for y in range(8):
            for x in range(8):
                px[ox + x, oy + y] = pixel(colors, data[(ty * 8 + y) * w + tx * 8 + x])
    return out


def render_logo():
    (w, h), data, colors = load_indexed(SRC / 'pokemon_logo.png')
    tmap = (SRC / 'pokemon_logo.bin').read_bytes()
    out = Image.new('RGBA', (256, 64))
    px = out.load()
    for row in range(8):
        for col in range(32):
            t = tmap[row * 32 + col]
            sx, sy = (t % (w // 8)) * 8, (t // (w // 8)) * 8
            for y in range(8):
                for x in range(8):
                    px[col * 8 + x, row * 8 + y] = pixel(colors, data[(sy + y) * w + sx + x])
    return out


def main():
    check = '--check' in sys.argv[1:]
    jobs = [
        ('emerald_version', lambda: render_tiles('emerald_version', 8, 4, 0, 8)),
        ('press_start', lambda: render_tiles('press_start', 4, 1, 48, 16)),
        ('pokemon_logo', render_logo),
    ]
    differs = False
    for name, render in jobs:
        img = render()
        target = OUT / (name + '.png')
        same = False
        if target.exists():
            old = Image.open(target).convert('RGBA')
            same = old.size == img.size and list(old.getdata()) == list(img.getdata())
        if check:
            print(('same' if same else 'DIFFERS'), target.relative_to(PROJECT_ROOT).as_posix())
            differs = differs or not same
        elif not same:
            OUT.mkdir(parents=True, exist_ok=True)
            img.save(target)
            print('wrote', target.relative_to(PROJECT_ROOT).as_posix())
        else:
            print('unchanged', target.relative_to(PROJECT_ROOT).as_posix())
    sys.exit(1 if differs else 0)


if __name__ == '__main__':
    main()
