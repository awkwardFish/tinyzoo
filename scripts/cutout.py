"""Turn flat cream-background character masters into trimmed transparent WebP.

Flood-fills from the image border through pixels close to the cream backdrop,
so interior whites (penguin belly, panda face) stay opaque. Re-run after
dropping new masters into art/masters:

    python3 scripts/cutout.py
"""

from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "art" / "masters"
OUT = ROOT / "src" / "assets" / "characters"
NAMES = [
    "elephant",
    "penguin",
    "lion",
    "monkey",
    "giraffe",
    "panda",
    "hippo",
    "turtle",
]


def _background(rgb: np.ndarray) -> np.ndarray:
    """Predict the cream backdrop as a smooth gradient fitted from the border."""
    h, w, _ = rgb.shape
    ring = 16
    mask = np.zeros((h, w), dtype=bool)
    mask[:ring, :] = True
    mask[-ring:, :] = True
    mask[:, :ring] = True
    mask[:, -ring:] = True
    ys, xs = np.where(mask)
    ys, xs = ys[::3], xs[::3]
    xn = xs / w
    yn = ys / h
    design = np.stack([xn, yn, xn**2, yn**2, xn * yn, np.ones(len(xs))], axis=1)
    yy, xx = np.mgrid[0:h, 0:w]
    xn = xx / w
    yn = yy / h
    full = np.stack([xn, yn, xn**2, yn**2, xn * yn, np.ones((h, w))], axis=2)
    pred = np.zeros_like(rgb)
    for channel in range(3):
        coef, *_ = np.linalg.lstsq(design, rgb[ys, xs, channel], rcond=None)
        pred[:, :, channel] = full @ coef
    return pred


def cutout(path: Path, thresh: float = 12.0) -> Image.Image:
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    h, w, _ = rgb.shape
    bg = _background(rgb)
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))

    bg_mask = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if dist[y, x] < thresh:
                bg_mask[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not bg_mask[y, x] and dist[y, x] < thresh:
                bg_mask[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if ny < 0 or nx < 0 or ny >= h or nx >= w:
                continue
            if bg_mask[ny, nx] or dist[ny, nx] >= thresh:
                continue
            bg_mask[ny, nx] = True
            q.append((ny, nx))

    # Swallow cream speckles left by JPEG noise, without walking into the character.
    for _ in range(2):
        grown = bg_mask.copy()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            grown |= np.roll(np.roll(bg_mask, dy, axis=0), dx, axis=1)
        bg_mask = bg_mask | (grown & (dist < thresh))

    # Soften the antialiased fringe and unmix the cream backdrop from those pixels.
    neighbor_bg = np.zeros_like(bg_mask)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        neighbor_bg |= np.roll(np.roll(bg_mask, dy, axis=0), dx, axis=1)
    neighbor_bg[0, :] = neighbor_bg[-1, :] = False
    neighbor_bg[:, 0] = neighbor_bg[:, -1] = False
    t0, t1 = thresh * 0.9, thresh * 2.15
    fringe = (~bg_mask) & neighbor_bg & (dist < t1)
    fade = np.clip((dist - t0) / (t1 - t0), 0.0, 1.0)
    alpha = np.where(bg_mask, 0.0, 255.0)
    alpha = np.where(fringe, fade * 255.0, alpha)
    mix = np.clip(alpha / 255.0, 0.08, 1.0)[..., None]
    unmixed = np.clip((rgb - bg * (1.0 - mix)) / mix, 0, 255)
    rgb = np.where(fringe[..., None], unmixed, rgb)

    rgba = np.dstack([rgb.astype(np.uint8), alpha.astype(np.uint8)])
    image = Image.fromarray(rgba, "RGBA")
    bbox = image.getchannel("A").point(lambda p: 255 if p > 12 else 0).getbbox()
    if not bbox:
        return image
    pad = 12
    left, top, right, bottom = bbox
    image = image.crop(
        (
            max(0, left - pad),
            max(0, top - pad),
            min(w, right + pad),
            min(h, bottom + pad),
        )
    )
    image = _fade_ground(image)
    image.thumbnail((768, 768), Image.Resampling.LANCZOS)
    return image


def _fade_ground(image: Image.Image) -> Image.Image:
    """Soften the painted ground disc into a short contact shadow."""
    arr = np.array(image).astype(np.float32)
    height = arr.shape[0]
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3]
    peak = rgb.max(axis=2)
    sat = (peak - rgb.min(axis=2)) / np.maximum(peak, 1)
    cream = (rgb[:, :, 0] > rgb[:, :, 2] + 8) & (sat < 0.34) & (peak > 185) & (rgb[:, :, 2] < 214)
    start = int(height * 0.72)
    span = max(1, height - start)
    ramp = np.clip((np.arange(height) - start) / span, 0, 1)[:, None]
    alpha = np.where(cream, alpha * (1 - ramp), alpha)
    arr[:, :, 3] = alpha
    faded = Image.fromarray(arr.astype(np.uint8), "RGBA")
    bbox = faded.getchannel("A").point(lambda p: 255 if p > 12 else 0).getbbox()
    if not bbox:
        return faded
    pad = 8
    left, top, right, bottom = bbox
    return faded.crop(
        (
            max(0, left - pad),
            max(0, top - pad),
            min(faded.width, right + pad),
            min(faded.height, bottom + pad),
        )
    )


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    preview = ROOT / "art" / "preview"
    preview.mkdir(parents=True, exist_ok=True)
    missing = 0
    for name in NAMES:
        src = next(SRC.glob(f"{name}.*"), None)
        if src is None:
            print(f"missing {name}", file=sys.stderr)
            missing += 1
            continue
        image = cutout(src)
        dest = OUT / f"{name}.webp"
        image.save(dest, "WEBP", quality=86, method=6)
        sheet = Image.new("RGBA", (image.width, image.height), (80, 190, 90, 255))
        sheet.alpha_composite(image)
        sheet.convert("RGB").save(preview / f"{name}.jpg", quality=85)
        print(f"{name}: {image.size[0]}x{image.size[1]} -> {dest.stat().st_size // 1024}KB")
    return missing


if __name__ == "__main__":
    raise SystemExit(main())
