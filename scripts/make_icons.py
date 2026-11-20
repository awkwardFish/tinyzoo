"""Build PWA icons from the elephant character."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "icons"
ELEPHANT = ROOT / "src" / "assets" / "characters" / "elephant.webp"


def backdrop(size: int) -> Image.Image:
    image = Image.new("RGB", (size, size))
    pixels = image.load()
    for y in range(size):
        t = y / max(1, size - 1)
        red = int(142 + (255 - 142) * min(1, t * 1.15))
        green = int(214 + (236 - 214) * t)
        blue = int(255 + (186 - 255) * t)
        for x in range(size):
            pixels[x, y] = (red, green, blue)
    draw = ImageDraw.Draw(image)
    draw.ellipse((-size * 0.08, size * 0.62, size * 1.08, size * 1.2), fill=(125, 206, 88))
    return image.convert("RGBA")


def compose(size: int, scale: float, y_shift: float) -> Image.Image:
    canvas = backdrop(size)
    animal = Image.open(ELEPHANT).convert("RGBA")
    target = int(size * scale)
    animal.thumbnail((target, target), Image.Resampling.LANCZOS)
    x = (size - animal.width) // 2
    y = int(size * y_shift)
    canvas.alpha_composite(animal, (x, y))
    return canvas.convert("RGB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    compose(512, 0.78, 0.16).save(OUT / "icon-512.png", optimize=True)
    compose(512, 0.62, 0.2).save(OUT / "icon-512-maskable.png", optimize=True)
    compose(192, 0.78, 0.16).save(OUT / "icon-192.png", optimize=True)
    compose(180, 0.78, 0.16).save(OUT / "apple-touch-icon.png", optimize=True)
    print("icons ready")


if __name__ == "__main__":
    main()
