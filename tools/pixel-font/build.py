"""Builds Krazy Pixel (woff2) from glyphs.py: every '#' becomes a square of PX units."""
import sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from glyphs import G

UPM, PX = 1000, 100
CAP = 7  # rows from the cap line to the baseline
ASC, DESC = 950, 300

def glyph_for(rows, top):
    pen = TTGlyphPen(None)
    for i, row in enumerate(rows):
        y_top = (CAP - (top + i)) * PX
        x = 0
        while x < len(row):
            if row[x] != '#':
                x += 1
                continue
            start = x
            while x < len(row) and row[x] == '#':
                x += 1
            y1, y0 = y_top, y_top - PX
            x0 = start * PX + PX // 2  # half a pixel of side bearing
            x1 = x * PX + PX // 2
            # Clockwise outer contour (TrueType).
            pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()
    width = (max(len(r) for r in rows) + 1) * PX
    return pen.glyph(), width

def main(out):
    names = ['.notdef', 'space', 'nbsp']
    cmap = {0x20: 'space', 0xA0: 'nbsp'}
    glyphs = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph(), 'nbsp': TTGlyphPen(None).glyph()}
    metrics = {'.notdef': (500, 0), 'space': (400, 0), 'nbsp': (400, 0)}
    for ch, (rows, top) in G.items():
        name = f'u{ord(ch):04X}'
        gl, w = glyph_for(rows, top)
        glyphs[name] = gl
        metrics[name] = (w, 0)
        cmap[ord(ch)] = name
        names.append(name)
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (metrics[n][0], 0) for n in names})
    fb.setupHorizontalHeader(ascent=ASC, descent=-DESC)
    fb.setupNameTable({'familyName': 'Krazy Pixel', 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=ASC, sTypoDescender=-DESC, usWinAscent=ASC, usWinDescent=DESC, sxHeight=500, sCapHeight=700)
    fb.setupPost()
    fb.font.flavor = 'woff2'
    fb.save(out)
    print('glyphs', len(names), '->', out)

main(sys.argv[1])
