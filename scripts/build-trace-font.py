"""Rebuild src/app/worksheet/fonts/SparkPlayTrace-*.woff2.

Takes Andika (Latin subset woff2 that next/font/google downloads into
.next/static/media after `next build`) and merges each glyph's overlapping
contours into one outline, so hollow/outlined worksheet letters have no
crossed lines where strokes meet. Renamed per the SIL OFL (Andika is a
Reserved Font Name).

  python -m pip install fonttools brotli skia-pathops
  python scripts/build-trace-font.py

Picks the Latin files automatically (the subset that contains A-Z).
"""
import glob
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps

FAMILY = "SparkPlay Trace"
found = {}
for f in glob.glob(".next/static/media/*.woff2"):
    t = TTFont(f)
    if (t["name"].getDebugName(1) or "") != "Andika":
        continue
    cmap = t.getBestCmap()
    if not all(ord(c) in cmap for c in "AZaz09\u00e9"):
        continue
    style = t["name"].getDebugName(2)
    if style in ("Regular", "Bold") and len(cmap) > len(found.get(style, (None, {}))[1]):
        found[style] = (f, cmap)

assert set(found) == {"Regular", "Bold"}, f"Andika Latin files not found (run next build first): {found.keys()}"
for style, (f, _) in found.items():
    t = TTFont(f)
    removeOverlaps(t, removeHinting=True)
    for rec in t["name"].names:
        if rec.nameID in (1, 16):
            rec.string = FAMILY
        elif rec.nameID == 4:
            rec.string = f"{FAMILY} {style}"
        elif rec.nameID == 6:
            rec.string = f"SparkPlayTrace-{style}"
        elif rec.nameID == 3:
            rec.string = f"SparkPlayTrace-{style};overlaps-removed"
    t.flavor = "woff2"
    out = f"src/app/worksheet/fonts/SparkPlayTrace-{style}.woff2"
    t.save(out)
    print("saved", out, "from", f)
