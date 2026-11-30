"""frame review helpers: python3 review.py <animal> strip f0 f1 step out.png [scale] | diff"""
import sys, numpy as np
from PIL import Image
animal, mode = sys.argv[1], sys.argv[2]
raw = f"/tmp/riv-{animal}-portrait"
if mode == "diff":
    import glob; fs = sorted(glob.glob(f"{raw}/f*.png")); prev = None; d = []
    for p in fs:
        a = np.asarray(Image.open(p).convert("RGBA"), np.float32)[::2, ::2]
        if prev is not None: d.append(np.abs(a - prev).mean())
        prev = a
    d = np.array(d); print("median", round(float(np.median(d)), 3))
    for i in np.argsort(d)[::-1][:15]: print(i + 1, round(float(d[i]), 2))
else:
    f0, f1, st, out = int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
    fr = list(range(f0, f1 + 1, st))
    ims = [Image.open(f"{raw}/f{f:05d}.png").convert("RGBA") for f in fr]
    bb = [im.getbbox() for im in ims]; box = (min(b[0] for b in bb) - 10, min(b[1] for b in bb) - 10, max(b[2] for b in bb) + 10, max(b[3] for b in bb) + 10)
    T = 260; cw, ch = box[2] - box[0], box[3] - box[1]; th = int(T * ch / cw); cols = min(6, len(fr)); rows = (len(fr) + cols - 1) // cols
    W = Image.new("RGB", (cols * T, rows * th), (60, 70, 90))
    for i, im in enumerate(ims):
        bg = Image.new("RGBA", im.size, (60, 70, 90, 255)); bg.alpha_composite(im)
        W.paste(bg.crop(box).convert("RGB").resize((T, th), Image.LANCZOS), ((i % cols) * T, (i // cols) * th))
    W.save(out)
