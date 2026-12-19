#!/usr/bin/env python3
"""
Generate warm picture-book style PWA icons and Apple Touch Icon for Peek-a-Boo ABC.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "public" / "icons"


def load_bold_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/seguisb.ttf",
        "C:/Windows/Fonts/comicbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                pass
    return ImageFont.load_default()


def draw_icon(size: int) -> Image.Image:
    # Supersample 2x for crisp anti-aliased edges
    s = size * 2
    img = Image.new("RGBA", (s, s), (253, 246, 233, 255))  # #FDF6E9 cream
    draw = ImageDraw.Draw(img)

    # Warm cream outer background + soft sunlit halo
    pad = int(s * 0.08)
    draw.rounded_rectangle(
        [pad, pad, s - pad, s - pad],
        radius=int(s * 0.22),
        fill=(255, 249, 238, 255),
        outline=(244, 211, 154, 255),
        width=int(s * 0.022),
    )

    # Soft macaron floating dots
    dots = [
        (0.20, 0.22, 0.055, (244, 151, 142, 255)),
        (0.80, 0.20, 0.048, (112, 193, 179, 255)),
        (0.82, 0.78, 0.052, (246, 200, 95, 255)),
        (0.18, 0.79, 0.044, (124, 173, 218, 255)),
    ]
    for cx, cy, r, col in dots:
        x0, y0 = int((cx - r) * s), int((cy - r) * s)
        x1, y1 = int((cx + r) * s), int((cy + r) * s)
        draw.ellipse([x0, y0, x1, y1], fill=col)

    # Cute Peek-a-Boo gift box / letter card in center
    card_w, card_h = int(s * 0.62), int(s * 0.56)
    cx0 = (s - card_w) // 2
    cy0 = int(s * 0.24)
    # Soft drop shadow
    draw.rounded_rectangle(
        [cx0, cy0 + int(s * 0.025), cx0 + card_w, cy0 + card_h + int(s * 0.025)],
        radius=int(s * 0.12),
        fill=(224, 204, 178, 180),
    )
    # Main card
    draw.rounded_rectangle(
        [cx0, cy0, cx0 + card_w, cy0 + card_h],
        radius=int(s * 0.12),
        fill=(255, 255, 255, 255),
        outline=(238, 142, 108, 255),
        width=int(s * 0.018),
    )

    # Colorful "ABC" letters inside card
    font = load_bold_font(int(s * 0.22))
    letters = [
        ("A", (232, 106, 88, 255), 0.34),
        ("B", (62, 168, 184, 255), 0.50),
        ("C", (239, 152, 60, 255), 0.66),
    ]
    for ch, col, x_ratio in letters:
        bbox = draw.textbbox((0, 0), ch, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        tx = int(s * x_ratio - tw / 2)
        ty = int(cy0 + card_h * 0.44 - th / 2 - bbox[1])
        draw.text((tx, ty), ch, font=font, fill=col)

    # Cute smiling eyes / little smile under ABC
    smile_y = int(cy0 + card_h * 0.72)
    draw.arc(
        [int(s * 0.43), smile_y - int(s * 0.03), int(s * 0.57), smile_y + int(s * 0.05)],
        start=15,
        end=165,
        fill=(74, 59, 50, 255),
        width=int(s * 0.015),
    )
    # Rosy cheeks
    cheek_r = int(s * 0.022)
    for rx in (0.37, 0.63):
        cx = int(s * rx)
        draw.ellipse(
            [cx - cheek_r, smile_y - cheek_r // 2, cx + cheek_r, smile_y + cheek_r + cheek_r // 2],
            fill=(248, 173, 165, 200),
        )

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    targets = [
        ("apple-touch-icon.png", 180),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ]
    for filename, sz in targets:
        icon = draw_icon(sz)
        out = ICONS_DIR / filename
        icon.save(out, format="PNG")
        print(f"Generated {out.relative_to(ROOT)} ({sz}x{sz})")


if __name__ == "__main__":
    main()
