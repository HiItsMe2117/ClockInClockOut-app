# Regenerates assets/icon.png, adaptive-icon.png and splash.png:  python3 scripts/make_icon.py assets
import math, sys
from PIL import Image, ImageDraw

S = 4  # supersample
TOP, BOT = (37, 99, 235), (30, 58, 138)       # blue gradient
WHITE, ACCENT = (255, 255, 255), (245, 158, 11)

def gradient(w, h):
    im = Image.new('RGB', (w, h))
    px = im.load()
    for y in range(h):
        t = y / (h - 1)
        c = tuple(round(TOP[i] + (BOT[i] - TOP[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return im

def draw_mark(d, cx, cy, r):
    """Clock with a counter-clockwise (rewind) arrow as its rim."""
    w = r * 0.16
    gap_a, gap_b = 190, 240  # gap in the rim, upper-left
    box = [cx - r, cy - r, cx + r, cy + r]
    d.arc(box, start=gap_b, end=gap_a, fill=WHITE, width=round(w))
    # round caps on the tail end
    a = math.radians(gap_a)
    tx, ty = cx + (r - w / 2) * math.cos(a), cy + (r - w / 2) * math.sin(a)
    d.ellipse([tx - w / 2, ty - w / 2, tx + w / 2, ty + w / 2], fill=WHITE)
    # arrowhead at the gap_b end, pointing counter-clockwise
    b = math.radians(gap_b)
    px, py = cx + (r - w / 2) * math.cos(b), cy + (r - w / 2) * math.sin(b)
    tdx, tdy = math.sin(b), -math.cos(b)          # CCW tangent
    ndx, ndy = math.cos(b), math.sin(b)           # outward normal
    L, H = r * 0.34, r * 0.25
    tip = (px + tdx * L * 0.75, py + tdy * L * 0.75)
    base1 = (px + ndx * H - tdx * L * 0.25, py + ndy * H - tdy * L * 0.25)
    base2 = (px - ndx * H - tdx * L * 0.25, py - ndy * H - tdy * L * 0.25)
    d.polygon([tip, base1, base2], fill=WHITE)
    # hands: minute to 12, hour to ~7 (an early start)
    def hand(angle_deg, length, width):
        a = math.radians(angle_deg)
        ex, ey = cx + length * math.cos(a), cy + length * math.sin(a)
        d.line([cx, cy, ex, ey], fill=WHITE, width=round(width))
        d.ellipse([ex - width / 2, ey - width / 2, ex + width / 2, ey + width / 2], fill=WHITE)
    hand(-90, r * 0.52, w * 0.85)
    hand(120, r * 0.36, w * 0.85)
    c = w * 0.95
    d.ellipse([cx - c, cy - c, cx + c, cy + c], fill=ACCENT)

def icon(path, size=1024, mark_scale=0.30, bg=None):
    big = size * S
    im = gradient(big, big) if bg is None else Image.new('RGB', (big, big), bg)
    draw_mark(ImageDraw.Draw(im), big / 2, big / 2, big * mark_scale)
    im.resize((size, size), Image.LANCZOS).save(path)

def splash(path, w=1284, h=2778, bg=(15, 17, 23)):
    im = Image.new('RGB', (w * S, h * S), bg)
    d = ImageDraw.Draw(im)
    # rounded tile with the icon look, centered
    t = 300 * S
    x0, y0 = (w * S - t) // 2, (h * S - t) // 2
    tile = gradient(t, t)
    mask = Image.new('L', (t, t), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, t - 1, t - 1], radius=t * 0.225, fill=255)
    im.paste(tile, (x0, y0), mask)
    draw_mark(d, w * S / 2, h * S / 2, t * 0.30)
    im.resize((w, h), Image.LANCZOS).save(path)

out = sys.argv[1]
icon(f'{out}/icon.png')
icon(f'{out}/adaptive-icon.png', mark_scale=0.22, bg=(30, 64, 175))  # Android crops to a circle/squircle; keep in safe zone
splash(f'{out}/splash.png')
print('ok')
