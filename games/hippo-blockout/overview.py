"""Design-sheet overview PNG: mockup stills + the 12-level ramp + legend."""
import json
from PIL import Image, ImageDraw, ImageFont
import render
B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; Rg = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
f1, f2, f3, f4 = ImageFont.truetype(B, 54), ImageFont.truetype(Rg, 24), ImageFont.truetype(B, 24), ImageFont.truetype(Rg, 20)
f5 = ImageFont.truetype(Rg, 17)
data = json.load(open('levels.json'))['levels']
W, H = 2400, 1640
im = Image.new('RGB', (W, H), (236, 247, 242)); d = ImageDraw.Draw(im)
d.text((50, 34), 'tinyZoo · Hippo "Toy Slide"  —  design sheet (PROPOSED)', font=f1, fill=(90, 60, 30))
d.text((52, 100), 'Slide each clay toy out through the door of its colour + symbol. Every toy that leaves splashes into the pond for Hippo.', font=f2, fill=(80, 70, 60))
d.text((52, 132), 'Drag = the toy follows the finger, stops anywhere, can always slide back → no dead ends, no reset button, no fail.', font=f2, fill=(80, 70, 60))
# stills
p = Image.open('/tmp/fp/f00455.jpg').resize((390, 844)); l = Image.open('/tmp/fl/f01000.jpg').resize((844, 390))
im.paste(p, (50, 180)); im.paste(l, (50, 1040 + 20 - 0) if False else (50, 1040 + 30))
d.text((50, 1030), 'Mockup stills (portrait L6 wrong-door bump · landscape L10 finish)', font=f4, fill=(90, 60, 30))
d.rounded_rectangle((460, 180, 894, 1010), 20, fill=(255, 255, 255))
y = 190
for title, lines in [
    ('Loop', ['Tray of toys; doors in the rim', 'Drag a toy → it slides & stops', 'Right door → out, arc, SPLASH', 'Hippo cheers (Rive happy)', 'Tray empty → big yawn hello', '(greet) + bubbles → next tray']),
    ('Feedback', ['Wrong door: bonk + door wobble,', 'Hippo "oh" (tap), its own door', 'glows, voice names the colour', 'Idle 5 s: soft ring on the', 'next useful toy (live BFS hint)']),
    ('Colour-blind safe', ['red ♥ heart  · blue drop', 'yellow ★ star · green leaf', 'symbol on every toy AND door']),
    ('Knobs', ['board 3×3 → 4×4 · toys 1 → 4', 'colours 1 → 4 · long toys', 'rock · min drags 1 → 7', 'setup drags 0 → 3']),
]:
    d.text((480, y), title, font=f3, fill=(170, 90, 40)); y += 34
    for s in lines: d.text((490, y), s, font=f4, fill=(70, 60, 50)); y += 27
    y += 14
# legend symbols
lx, ly = 480, 900
for i, c in enumerate('RBYG'):
    d.rounded_rectangle((lx + i * 100, ly, lx + i * 100 + 80, ly + 80), 18, fill=render.COL[c]); render.symbol(d, lx + i * 100 + 40, ly + 40, 24, c, (255, 255, 255))
# level grid
gx, gy, cw, chh = 920, 180, 370, 452
for k, L in enumerate(data):
    r = render.render_png(L, f'/tmp/ov{k}.png', cell=80, title=False).convert('RGB')
    r.thumbnail((cw - 20, 300)); x = gx + (k % 4) * cw; y = gy + (k // 4) * chh
    d.rounded_rectangle((x, y, x + cw - 14, y + chh - 16), 18, fill=(255, 255, 255))
    d.text((x + 14, y + 10), f"L{L['level']} {L['name']}", font=f3, fill=(90, 60, 30))
    im.paste(r, (x + (cw - 14 - r.width) // 2, y + 44))
    m = L['metrics']
    d.text((x + 14, y + chh - 98), f"{L['board']['w']}×{L['board']['h']} · {m['blocks']} toys · {m['colours']} col · rock {len(L['rocks'])}", font=f5, fill=(70, 60, 50))
    d.text((x + 14, y + chh - 70), f"min {m['min_moves']} drags (setup {m['setup_moves']}) · D {m['difficulty']}", font=f5, fill=(70, 60, 50))
    d.text((x + 14, y + chh - 44), f"toddler sim ≈ {m['toddler_drags']} drags · dead ends 0", font=f5, fill=(120, 110, 100))
im.save('design-overview.png'); print(im.size)
