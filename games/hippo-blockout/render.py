"""ASCII + PNG renders of levels.json using production clay art (no symbols)."""
import json, os, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, '/workspace/tinyzoo/art/v1/work/games-hippo')
import process_v4_production as prod

SHAPE_CELLS = {
    '1x1': [(0, 0)], '2x1': [(0, 0), (1, 0)],
    '1x2': [(0, 0), (0, 1)], 'L': [(0, 0), (0, 1), (1, 1)],
}
# Kept for overview colour chips (no symbols).
COL = {'R': (230, 65, 46), 'B': (74, 174, 223), 'Y': (242, 186, 38), 'G': (111, 168, 59)}


def ascii_board(L):
    w, h = L['board']['w'], L['board']['h']
    g = [['.'] * w for _ in range(h)]
    for (x, y) in L['rocks']:
        g[y][x] = '#'
    for b in L['bricks']:
        for dx, dy in SHAPE_CELLS[b['shape']]:
            g[b['y'] + dy][b['x'] + dx] = b['colour']
    rim = {}
    for d in L['doors']:
        for i in range(d['start'], d['start'] + d['length']):
            rim[(d['side'], i)] = d['colour'].lower()
    out = ['+' + ''.join(rim.get(('N', x), '-') * 2 for x in range(w)) + '+']
    for y in range(h):
        out.append(rim.get(('W', y), '|') + ''.join(c + ' ' for c in g[y]) + rim.get(('E', y), '|'))
    out.append('+' + ''.join(rim.get(('S', x), '-') * 2 for x in range(w)) + '+')
    return '\n'.join(out)


def _font(size, bold=True):
    name = 'DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'
    p = Path('/usr/share/fonts/truetype/dejavu') / name
    return ImageFont.truetype(str(p), size) if p.exists() else ImageFont.load_default()


def render_png(L, path, cell=110, title=True):
    canvas, extra = prod.compose_level_art(L, extra=80)
    scale = cell / 512.0
    nw, nh = max(1, int(round(canvas.width * scale))), max(1, int(round(canvas.height * scale)))
    art = canvas.resize((nw, nh), Image.Resampling.LANCZOS)
    top = 64 if title else 16
    pad = 16
    W, H = art.width + 2 * pad, art.height + top + pad
    im = Image.new('RGBA', (W, H), (232, 246, 240, 255))
    im.paste(art, (pad, top), art)
    if title:
        d = ImageDraw.Draw(im)
        m = L['metrics']
        d.text((pad, 16), f"L{L['level']} {L['name']}  ·  {m['min_moves']} drags",
               font=_font(26), fill=(90, 60, 30))
    rgb = im.convert('RGB')
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    rgb.save(path)
    return im


if __name__ == '__main__':
    here = Path(__file__).resolve().parent
    data = json.loads((here / 'levels.json').read_text())
    out = here / 'renders'
    out.mkdir(exist_ok=True)
    for L in data['levels']:
        render_png(L, out / f"level{L['level']:02d}.png")
        print('rendered', L['level'])
    print('rendered', len(data['levels']))
