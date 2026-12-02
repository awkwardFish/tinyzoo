"""Compose the hippo pond scene (art v1) for the mockup using the approved layout rule:
bg = sky+far+mid, fg = the two corner cattail clusters (drawn over the hippo for depth). 2x of 390x844 / 844x390."""
import sys
sys.path.insert(0, '/workspace/tinyzoo/art/v1/tools')
from PIL import Image
import build_scenes as bs
S = '/workspace/tinyzoo/art/v1/scenes/hippo'
L = {k: Image.open(f'{S}/{k}.{"jpg" if k.startswith("sky") else "png"}').convert('RGBA')
     for k in ('sky-portrait', 'sky-landscape', 'far', 'mid', 'fg-left', 'fg-right')}
t = bs.TUNE['hippo']; out = '/workspace/tinyzoo/rive-tools/www/hippo-mock'
for tag, W, H, portrait in (('portrait', 780, 1688, True), ('landscape', 1688, 780, False)):
    # build at @3x like the real layout (so strip scale matches), then downsize to 2x
    W3, H3 = W * 3 // 2, H * 3 // 2
    full, _, _ = bs.compose('hippo', L, W3, H3, portrait, t)
    can = Image.new('RGBA', (W3, H3)); can.alpha_composite(bs.cover(L['sky-portrait' if portrait else 'sky-landscape'], W3, H3))
    mid_h = L['mid'].height * max(1.0, W3 / L['mid'].width)
    bs.place_strip(can, L['far'], H3 - mid_h * t['far_lift']); bs.place_strip(can, L['mid'], H3)
    fg = Image.new('RGBA', (W3, H3)); fh = int(H3 * (t['fg_p'] if portrait else t['fg_l']))
    for side in ('fg-left', 'fg-right'):
        f = L[side]; s = min(fh / f.height, (0.40 if portrait else 0.26) * W3 / f.width)
        f = f.resize((int(f.width * s), int(f.height * s)), Image.LANCZOS)
        fg.alpha_composite(f, (0 if side == 'fg-left' else W3 - f.width, H3 - f.height))
    can.resize((W, H), Image.LANCZOS).convert('RGB').save(f'{out}/bg-{tag}.jpg', quality=92)
    fg.resize((W, H), Image.LANCZOS).save(f'{out}/fg-{tag}.png')
print('ok')
