"""ASCII + PNG renders of levels.json (clay-ish bricks, symbol on every brick + door for colour-blind kids)."""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

def ascii_board(L):
    w, h = L['board']['w'], L['board']['h']
    g = [['.'] * w for _ in range(h)]
    for (x, y) in L['rocks']: g[y][x] = '#'
    for i, b in enumerate(L['bricks']):
        cells = {'1x1': [(0, 0)], '2x1': [(0, 0), (1, 0)], '1x2': [(0, 0), (0, 1)], 'L': [(0, 0), (0, 1), (1, 1)]}[b['shape']]
        for dx, dy in cells: g[b['y'] + dy][b['x'] + dx] = b['colour']
    rim = {}
    for d in L['doors']:
        for i in range(d['start'], d['start'] + d['length']): rim[(d['side'], i)] = d['colour'].lower()
    out = ['+' + ''.join(rim.get(('N', x), '-') * 2 for x in range(w)) + '+']
    for y in range(h):
        out.append(rim.get(('W', y), '|') + ''.join(c + ' ' for c in g[y]) + rim.get(('E', y), '|'))
    out.append('+' + ''.join(rim.get(('S', x), '-') * 2 for x in range(w)) + '+')
    return '\n'.join(out)

COL = {'R': (236, 92, 84), 'B': (76, 150, 232), 'Y': (250, 200, 60), 'G': (96, 190, 96)}
SHAPE_CELLS = {'1x1': [(0, 0)], '2x1': [(0, 0), (1, 0)], '1x2': [(0, 0), (0, 1)], 'L': [(0, 0), (0, 1), (1, 1)]}

def symbol(d, cx, cy, r, kind, fill):
    if kind == 'R':  # heart
        d.ellipse((cx - r, cy - r * .75, cx, cy + r * .2), fill=fill); d.ellipse((cx, cy - r * .75, cx + r, cy + r * .2), fill=fill)
        d.polygon([(cx - r * .97, cy - r * .1), (cx + r * .97, cy - r * .1), (cx, cy + r)], fill=fill)
    elif kind == 'B':  # drop
        d.ellipse((cx - r * .72, cy - r * .2, cx + r * .72, cy + r * .95), fill=fill)
        d.polygon([(cx - r * .66, cy + r * .2), (cx + r * .66, cy + r * .2), (cx, cy - r)], fill=fill)
    elif kind == 'Y':  # star
        pts = []
        for k in range(10):
            a = -math.pi / 2 + k * math.pi / 5; rr = r if k % 2 == 0 else r * .45
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        d.polygon(pts, fill=fill)
    elif kind == 'G':  # leaf: a pointed lens tilted 45 degrees
        up = [(-1 + k / 20, 0.5 * (1 - (-1 + k / 20) ** 2)) for k in range(41)]
        lo = [(u, -v) for u, v in reversed(up)]
        c = math.sqrt(.5)
        d.polygon([(cx + r * (u - v) * c, cy + r * (-u - v) * c) for u, v in up + lo], fill=fill)

def clay_rect(im, box, col, rad):
    x0, y0, x1, y1 = [int(v) for v in box]; w, h = x1 - x0, y1 - y0
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((x0 + 3, y0 + 8, x1 + 3, y1 + 8), rad, fill=(40, 30, 20, 90))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    base = Image.new('RGBA', (w, h), (0, 0, 0, 0)); bd = ImageDraw.Draw(base)
    dark = tuple(int(c * .78) for c in col); light = tuple(min(255, int(c + (255 - c) * .45)) for c in col)
    bd.rounded_rectangle((0, 0, w - 1, h - 1), rad, fill=dark + (255,))
    bd.rounded_rectangle((2, 1, w - 3, h - 7), rad, fill=col + (255,))
    hl = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(hl).ellipse((w * .1, h * .06, w * .7, h * .42), fill=light + (150,))
    base.alpha_composite(hl.filter(ImageFilter.GaussianBlur(min(w, h) * .08)))
    mask = Image.new('L', (w, h), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), rad, fill=255)
    base.putalpha(Image.composite(base.getchannel('A'), Image.new('L', (w, h), 0), mask))
    im.alpha_composite(base, (x0, y0))

def render_png(L, path, cell=110, title=True):
    w, h = L['board']['w'], L['board']['h']; rim = 34; pad = 40; top = 70 if title else pad
    W, H = max(w * cell + 2 * (rim + pad), 470), h * cell + 2 * rim + top + pad
    im = Image.new('RGBA', (W, H), (232, 246, 240, 255)); d = ImageDraw.Draw(im)
    bx, by = pad, top
    clay_rect(im, (bx, by, bx + w * cell + 2 * rim, by + h * cell + 2 * rim), (196, 150, 104), 30)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((bx + rim, by + rim, bx + rim + w * cell, by + rim + h * cell), 14, fill=(240, 222, 186))
    for x in range(w):
        for y in range(h):
            if (x + y) % 2: d.rounded_rectangle((bx + rim + x * cell + 4, by + rim + y * cell + 4, bx + rim + (x + 1) * cell - 4, by + rim + (y + 1) * cell - 4), 12, fill=(232, 210, 170))
    for dr in L['doors']:
        c = COL[dr['colour']]; s, a, n = dr['side'], dr['start'], dr['length']
        if s in 'NS':
            x0 = bx + rim + a * cell + 8; x1 = bx + rim + (a + n) * cell - 8
            y0 = by + 2 if s == 'N' else by + rim + h * cell + 2; y1 = y0 + rim - 4
        else:
            y0 = by + rim + a * cell + 8; y1 = by + rim + (a + n) * cell - 8
            x0 = bx + 2 if s == 'W' else bx + rim + w * cell + 2; x1 = x0 + rim - 4
        d.rounded_rectangle((x0, y0, x1, y1), 12, fill=c)
        symbol(d, (x0 + x1) / 2, (y0 + y1) / 2, 10, dr['colour'], (255, 255, 255))
    for (x, y) in L['rocks']:
        clay_rect(im, (bx + rim + x * cell + 10, by + rim + y * cell + 14, bx + rim + (x + 1) * cell - 10, by + rim + (y + 1) * cell - 8), (150, 140, 130), 40)
    for b in L['bricks']:
        cs = SHAPE_CELLS[b['shape']]; mx = max(c[0] for c in cs) + 1; my = max(c[1] for c in cs) + 1
        x0 = bx + rim + b['x'] * cell + 6; y0 = by + rim + b['y'] * cell + 6
        clay_rect(im, (x0, y0, x0 + mx * cell - 12, y0 + my * cell - 12), COL[b['colour']], 26)
        d = ImageDraw.Draw(im)
        for dx, dy in cs:
            symbol(d, x0 + dx * cell + cell / 2 - 6, y0 + dy * cell + cell / 2 - 8, 22, b['colour'], (255, 255, 255, 235))
    if title:
        f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
        m = L['metrics']
        d.text((pad, 18), f"L{L['level']} {L['name']}  ·  {m['min_moves']} drags", font=f, fill=(90, 60, 30))
    im.convert('RGB').save(path)
    return im

if __name__ == '__main__':
    data = json.load(open('levels.json')); os.makedirs('renders', exist_ok=True)
    for L in data['levels']:
        render_png(L, f"renders/level{L['level']:02d}.png")
    print('rendered', len(data['levels']))
