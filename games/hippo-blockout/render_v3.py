"""Renders of levels-v3.json with production clay art + v3 prototype art
(3-cell toys, grey pebble bricks, 3-cell doors). Writes renders-v3/levelNN.png,
renders-v3/overview.png and levels-v3.txt."""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, '/workspace/tinyzoo/art/v1/work/games-hippo')
import process_v4_production as prod
from render import _font

HERE = Path(__file__).resolve().parent
NEW = Path('/workspace/tinyzoo/art/v1/work/games-hippo/v3-newart')
NAME = {'R': 'red', 'B': 'blue', 'Y': 'yellow', 'G': 'green', 'X': 'grey'}
DIM = {'1x1': (1, 1), '2x1': (2, 1), '1x2': (1, 2), '3x1': (3, 1), '1x3': (1, 3)}
ASCII_CELLS = lambda s: [(dx, dy) for dy in range(DIM[s][1]) for dx in range(DIM[s][0])]

def art_path(kind, name):
    p = prod.ART / kind / name
    return p if p.exists() else NEW / kind / name

def paste_doors(scene, ox, oy, level, scale=1.0):
    bw, bh = level['board']['w'], level['board']['h']
    for d in level['doors']:
        side = d['side'].lower()
        spr = Image.open(art_path('doors', f"door_{NAME[d['colour']]}_{d['length']}_{side}.png")).convert('RGBA')
        ax, ay = prod.door_xy(side, d['start'], d['length'], bw, bh)
        scene.alpha_composite(spr, (int(round(ox + ax)), int(round(oy + ay))))

def paste_bricks_rocks(scene, ox, oy, level, scale=1.0):
    fx, fy = prod.PAD + prod.RIM['w'], prod.PAD + prod.RIM['n']
    cell = prod.CELL
    rock = Image.open(prod.ART / 'rock.png').convert('RGBA')
    for rx, ry in level.get('rocks') or []:
        r = rock.resize((cell, cell), Image.Resampling.LANCZOS)
        scene.alpha_composite(r, (int(ox + fx + rx * cell), int(oy + fy + ry * cell)))
    for b in level['bricks']:
        spr = Image.open(art_path('toys', f"toy_{NAME[b['colour']]}_{b['shape']}.png")).convert('RGBA')
        w, h = DIM[b['shape']]
        spr = spr.resize((w * cell, h * cell), Image.Resampling.LANCZOS)
        scene.alpha_composite(spr, (int(ox + fx + b['x'] * cell), int(oy + fy + b['y'] * cell)))

prod.paste_doors = paste_doors
prod.paste_bricks_rocks = paste_bricks_rocks

def ascii_board(L):
    w, h = L['board']['w'], L['board']['h']
    g = [['.'] * w for _ in range(h)]
    for x, y in L['rocks']: g[y][x] = '#'
    for b in L['bricks']:
        ch = b['colour'] if b['colour'] != 'X' else 'x'
        for dx, dy in ASCII_CELLS(b['shape']): g[b['y'] + dy][b['x'] + dx] = ch
    rim = {}
    for d in L['doors']:
        for i in range(d['start'], d['start'] + d['length']): rim[(d['side'], i)] = d['colour'].lower()
    out = ['+' + ''.join(rim.get(('N', x), '-') * 2 for x in range(w)) + '+']
    for y in range(h):
        out.append(rim.get(('W', y), '|') + ''.join(c + ' ' for c in g[y]) + rim.get(('E', y), '|'))
    out.append('+' + ''.join(rim.get(('S', x), '-') * 2 for x in range(w)) + '+')
    return '\n'.join(out)

def render_png(L, path, cell=110):
    canvas, _ = prod.compose_level_art(L, extra=80)
    s = cell / 512.0
    art = canvas.resize((round(canvas.width * s), round(canvas.height * s)), Image.Resampling.LANCZOS)
    top, pad = 92, 16
    im = Image.new('RGBA', (max(art.width + 2 * pad, 520), art.height + top + pad), (232, 246, 240, 255))
    im.paste(art, ((im.width - art.width) // 2, top), art)
    d = ImageDraw.Draw(im); m = L['metrics']
    d.text((pad, 12), f"L{L['level']} {L['name']}", font=_font(26), fill=(90, 60, 30))
    d.text((pad, 48), f"{m['min_moves']} drags · interaction +{m['interaction']} · chain {m['chain_depth']} · "
           f"{L['board']['w']}x{L['board']['h']} · new: {', '.join(L['mechanics_new']) or '-'}",
           font=_font(15, False), fill=(110, 85, 60))
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    im.convert('RGB').save(path)
    return im.convert('RGB')

if __name__ == '__main__':
    data = json.loads((HERE / 'levels-v3.json').read_text())
    ims, txt = [], []
    for L in data['levels']:
        ims.append(render_png(L, HERE / 'renders-v3' / f"level{L['level']:02d}.png"))
        txt.append(f"L{L['level']} {L['name']}  ({L['board']['w']}x{L['board']['h']}, min {L['metrics']['min_moves']})\n" + ascii_board(L))
    (HERE / 'levels-v3.txt').write_text('\n\n'.join(txt) + '\n')
    cols = 3; tw = 560
    th = [int(i.height * tw / i.width) for i in ims]
    rows = [th[i:i + cols] for i in range(0, len(ims), cols)]
    H = sum(max(r) for r in rows)
    sheet = Image.new('RGB', (cols * tw, H), (232, 246, 240)); y = 0
    for ri, r in enumerate(rows):
        for ci in range(len(r)):
            i = ri * cols + ci
            sheet.paste(ims[i].resize((tw, th[i]), Image.Resampling.LANCZOS), (ci * tw, y))
        y += max(r)
    sheet.save(HERE / 'renders-v3' / 'overview.png'); print('rendered', len(ims))
