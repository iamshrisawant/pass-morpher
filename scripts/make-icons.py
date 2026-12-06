#!/usr/bin/env python3
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
BACKGROUND = (47, 111, 79, 255)
FOREGROUND = (255, 255, 255, 255)
GLYPH = "@"


def draw_glyph(draw, size, scale):
    font = ImageFont.truetype(FONT, int(size * scale))
    box = draw.textbbox((0, 0), GLYPH, font=font)
    width = box[2] - box[0]
    height = box[3] - box[1]
    x = (size - width) / 2 - box[0]
    y = (size - height) / 2 - box[1]
    draw.text((x, y), GLYPH, font=font, fill=FOREGROUND)


def rounded_icon(size):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=BACKGROUND)
    draw_glyph(draw, size, 0.55)
    return image


def full_bleed_icon(size, scale):
    image = Image.new("RGBA", (size, size), BACKGROUND)
    draw = ImageDraw.Draw(image)
    draw_glyph(draw, size, scale)
    return image


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for size in (192, 512):
        rounded_icon(size).save(OUT / f"icon-{size}.png")
    full_bleed_icon(512, 0.42).save(OUT / "icon-maskable-512.png")
    full_bleed_icon(180, 0.55).convert("RGB").save(OUT / "apple-touch-icon.png")


if __name__ == "__main__":
    main()
