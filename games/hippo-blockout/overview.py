"""Design-sheet overview PNG: mockup stills + the 15-level ramp + legend."""
import json, os
from PIL import Image, ImageDraw, ImageFont
import render
B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; Rg = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
f1, f2, f3, f4 = ImageFont.truetype(B, 48), ImageFont.truetype(Rg, 22), ImageFont.truetype(B, 20), ImageFont.truetype(Rg, 18)
f5 = ImageFont.truetype(Rg, 15)
data = json.load(open('levels.json'))['levels']
W, H = 2480, 2680
im = Image.new('RGB', (W, H), (236, 247, 242)); d = ImageDraw.Draw(im)
d.text((50, 28), 'tinyZoo · Hippo "Toy Slide"  —  design sheet v2', font=f1, fill=(90, 60, 30))
d.text((52, 88), 'Slide each clay brick out through the door of its colour. The brick slides through the opening and vanishes (clip + poof).', font=f2, fill=(80, 70, 60))
d.text((52, 116), 'Drag = the toy follows the finger, stops anywhere, can always slide back → no dead ends, no reset button, no fail. 15 levels, boards 3×3 to 6×7.', font=f2, fill=(80, 70, 60))

# stills if present
port = next((p for p in ['/tmp/v2-port-f400.jpg', '/tmp/hippo-v2-port/f00400.jpg'] if os.path.exists(p)), None)
land = next((p for p in ['/tmp/v2-land-f400.jpg', '/tmp/hippo-v2-land/f00400.jpg'] if os.path.exists(p)), None)
if port:
    p = Image.open(port).resize((390, 844))
    im.paste(p, (50, 160))
if land and os.path.exists(land):
    l = Image.open(land).resize((844, 390))
    im.paste(l, (460, 614))
d.text((50, 1010), 'Mockup stills (portrait L8 exit · landscape when recorded: mid L8 / hard L15, slide-out-and-vanish)', font=f4, fill=(90, 60, 30))

d.rounded_rectangle((460, 160, 894, 600), 20, fill=(255, 255, 255))
y = 172
for title, lines in [
    ('Loop', ['Tray of Duplo bricks; chunky', 'colour doors in the wooden rim', 'Drag a brick → it slides & stops', 'Right door → slide through, poof', 'Hippo cheers (Rive happy)', 'Tray empty → yawn hello + next']),
    ('Feedback', ['Wrong door: bonk + door wobble,', 'Hippo "oh" (tap), its own door', 'glows, voice names the colour', 'Idle 5 s: soft glow on the', 'next useful toy (capped A* hint)']),
    ('Colour only (open Q)', ['no symbols — colour alone', 'identifies toys and doors', 'distinct hues + shape-safe', 'palette (DESIGN §12.7)']),
    ('Knobs (v2)', ['board 3×3 → 6×7 · toys 1 → 6', 'colours 1 → 4 · long toys', 'rocks 0 → 3 · min drags 1 → 12', '0 start-exits from L5']),
]:
    d.text((480, y), title, font=f3, fill=(170, 90, 40)); y += 28
    for s in lines: d.text((490, y), s, font=f5, fill=(70, 60, 50)); y += 22
    y += 8
lx, ly = 480, 1010
for i, c in enumerate('RBYG'):
    d.rounded_rectangle((lx + i * 90, ly, lx + i * 90 + 72, ly + 72), 16, fill=render.COL[c])

# 5 x 3 level grid
gx, gy, cw, chh = 40, 1100, 480, 510
for k, L in enumerate(data):
    r = render.render_png(L, f'/tmp/ov{k}.png', cell=64, title=False).convert('RGB')
    r.thumbnail((cw - 24, 340)); x = gx + (k % 5) * cw; y = gy + (k // 5) * chh
    d.rounded_rectangle((x, y, x + cw - 16, y + chh - 16), 18, fill=(255, 255, 255))
    d.text((x + 14, y + 10), f"L{L['level']} {L['name']}", font=f3, fill=(90, 60, 30))
    im.paste(r, (x + (cw - 16 - r.width) // 2, y + 40))
    m = L['metrics']
    d.text((x + 14, y + chh - 92), f"{L['board']['w']}×{L['board']['h']} · {m['blocks']} toys · {m['colours']} col · rocks {len(L['rocks'])}", font=f5, fill=(70, 60, 50))
    d.text((x + 14, y + chh - 70), f"min {m['min_moves']} (setup {m['setup_moves']}) · exits0 {m['exits_at_start']} · depth {m['blocking_depth']}", font=f5, fill=(70, 60, 50))
    d.text((x + 14, y + chh - 48), f"D {m['difficulty']} · dead ends 0", font=f5, fill=(120, 110, 100))
im.save('design-overview.png'); print(im.size)
