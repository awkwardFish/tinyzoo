"""contact sheet from the rendered portrait frames: python3 contact.py <animal> f1:label f2:label ..."""
import sys, json
from PIL import Image, ImageDraw, ImageFont
animal = sys.argv[1]; items = [(int(x.split(":")[0]), x.split(":", 1)[1]) for x in sys.argv[2:]]
src = f"/tmp/riv-{animal}-portrait-c"
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
h = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
# crop box: union of the animal's non-sky pixels over the chosen frames
import numpy as np
raw = f"/tmp/riv-{animal}-portrait"
boxes = [Image.open(f"{raw}/f{n:05d}.png").getbbox() for n, _ in items]
x0 = min(b[0] for b in boxes) // 2; y0 = min(b[1] for b in boxes) // 2; x1 = max(b[2] for b in boxes) // 2; y1 = max(b[3] for b in boxes) // 2
x0, y0, x1, y1 = max(0, x0 - 15), max(70, y0 - 15), min(390, x1 + 15), min(844, y1 + 15)
cw = x1 - x0; ch = y1 - y0; T = (300, int(300 * ch / cw)); cols = 8; rows = (len(items) + cols - 1) // cols
W = Image.new('RGB', (cols * T[0], 60 + rows * (T[1] + 30)), (236, 240, 246)); d = ImageDraw.Draw(W)
d.text((12, 14), f'{animal}.riv - frames captured from the Rive web runtime (390x844 sample, 30 fps)', font=h, fill=(40, 40, 50))
for i, (n, l) in enumerate(items):
    im = Image.open(f'{src}/f{n:05d}.png').convert('RGB').crop((x0, y0, x1, y1)).resize(T, Image.LANCZOS)
    x = (i % cols) * T[0]; y = 60 + (i // cols) * (T[1] + 30)
    W.paste(im, (x, y)); d.text((x + 8, y + T[1] + 4), f'{l}  {n / 30:.1f}s', font=f, fill=(50, 50, 60))
W.save(f'/workspace/tinyzoo/art/v1/rive/{animal}/{animal}-contact-sheet.png', optimize=True)
print(W.size)
