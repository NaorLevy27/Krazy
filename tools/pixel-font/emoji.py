"""Krazy Emoji: every emoji the app uses, pixelated from Noto Color Emoji (OFL) into a
14×14 grid in the app's palette, with a dark outline, packed as a COLR colour font."""
import re, sys, pathlib
from PIL import Image, ImageDraw, ImageFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.colorLib.builder import buildCOLR, buildCPAL

ROOT = pathlib.Path(__file__).resolve().parents[2]
NOTO = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
N = 14

PALETTE = [
    '#fbf4ea', '#efe0cd', '#dcc6ac', '#bfa286',
    '#f4cccb', '#e3a5aa', '#c97f89', '#9e5865',
    '#ddd1ee', '#b9a5d6', '#8e79b3', '#6a5a8c',
    '#cddcaf', '#a8c088', '#86a46b', '#668454', '#4b6240',
    '#d3ebdd', '#a3d3bb', '#74ad92',
    '#dbeaf2', '#acd0e4', '#84b2cf', '#5f8fb3', '#46709a',
    '#f7d6b8', '#e9b08a', '#c98962',
    '#fbe9a2', '#e8c35a', '#c49a35',
    '#8d6752', '#6b4b3c', '#4a3530',
    '#e7e1da', '#cfc6bd', '#a89d93', '#7d736b',
    '#ffffff', '#e07a6f', '#b8504a', '#f2a65a', '#3e2e2b',
]
RGB = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in PALETTE]
INK = PALETTE.index('#3e2e2b')

def nearest(c):
    r, g, b = c
    return min(range(len(RGB)), key=lambda i: (RGB[i][0] - r) ** 2 * 0.3 + (RGB[i][1] - g) ** 2 * 0.59 + (RGB[i][2] - b) ** 2 * 0.11)

def collect():
    pat = re.compile('[\U0001F300-\U0001FAFF☀-➿⭐⬆↔-⇿]')
    found = set()
    for p in list((ROOT / 'apps/web/src').rglob('*.ts*')) + list((ROOT / 'packages').rglob('*.ts')):
        if 'node_modules' in p.parts:
            continue
        found |= set(pat.findall(p.read_text(encoding='utf-8')))
    # The app's own pixel font draws these; text symbols stay text.
    return sorted(found - set('★✓✕↔→←✦♥'))

def grid(ch, font):
    im = Image.new('RGBA', (160, 160), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((12, 12), ch, font=font, embedded_color=True)
    box = im.getbbox()
    if not box:
        return None
    im = im.crop(box)
    w, h = im.size
    s = max(w, h)
    sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    sq.paste(im, ((s - w) // 2, (s - h) // 2))
    small = sq.resize((N - 2, N - 2), Image.BOX)
    cells = [[None] * N for _ in range(N)]
    for y in range(N - 2):
        for x in range(N - 2):
            r, g, b, a = small.getpixel((x, y))
            if a >= 110:
                k = 255 / a
                cells[y + 1][x + 1] = nearest((min(255, r * k), min(255, g * k), min(255, b * k)))
    # A one-pixel outline in ink, around the shape.
    out = [row[:] for row in cells]
    for y in range(N):
        for x in range(N):
            if cells[y][x] is not None:
                continue
            if any(0 <= y + dy < N and 0 <= x + dx < N and cells[y + dy][x + dx] is not None for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y][x] = INK
    return out

UPM, PX = 1400, 100

def rects(pen, cells, k):
    for y, row in enumerate(cells):
        x = 0
        while x < N:
            if row[x] != k:
                x += 1
                continue
            s = x
            while x < N and row[x] == k:
                x += 1
            top = (12 - y) * PX
            x0, x1, y0, y1 = (s + 1) * PX, (x + 1) * PX, top - PX, top
            pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()

def main(out):
    font = ImageFont.truetype(NOTO, 109)
    chars = collect()
    names, glyphs, metrics, cmap, layers = ['.notdef', 'space', 'vs16', 'zwj'], {}, {}, {0x20: 'space', 0xFE0F: 'vs16', 0x200D: 'zwj'}, {}
    for n in names:
        glyphs[n] = TTGlyphPen(None).glyph()
        metrics[n] = (0 if n in ('vs16', 'zwj') else 800, 0)
    for ch in chars:
        cells = grid(ch, font)
        if cells is None:
            continue
        base = f'u{ord(ch):04X}'
        used = sorted({c for row in cells for c in row if c is not None})
        lay = []
        union = TTGlyphPen(None)
        for k in used:
            ln = f'{base}.c{k}'
            pen = TTGlyphPen(None)
            rects(pen, cells, k)
            rects(union, cells, k)
            glyphs[ln] = pen.glyph()
            metrics[ln] = (15 * PX, 0)
            names.append(ln)
            lay.append((ln, k))
        glyphs[base] = union.glyph()
        metrics[base] = (15 * PX, 0)
        names.append(base)
        cmap[ord(ch)] = base
        layers[base] = lay
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (metrics[n][0], 0) for n in names})
    fb.setupHorizontalHeader(ascent=1200, descent=-200)
    fb.setupNameTable({'familyName': 'Krazy Emoji', 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=1200, sTypoDescender=-200, usWinAscent=1200, usWinDescent=200)
    fb.setupPost()
    fb.font['COLR'] = buildCOLR(layers, version=0)
    fb.font['CPAL'] = buildCPAL([[tuple(v / 255 for v in c) + (1.0,) for c in RGB]])
    fb.font.flavor = 'woff2'
    fb.save(out)
    print(len(layers), 'emoji ->', out)

main(sys.argv[1])
