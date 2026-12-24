"""Images for the deck that no file in public/ holds: make_images.py out-dir"""
import math, sys
from pathlib import Path
from PIL import Image, ImageDraw

root, out = Path(__file__).resolve().parents[4], Path(sys.argv[1])
# The EU emblem by its official construction: 3:2, 12 stars of radius h/18 on a circle of radius h/3.
h = 1200
flag = Image.new("RGB", (h * 3 // 2, h), "#003399")
draw = ImageDraw.Draw(flag)
for k in range(12):
    cx, cy = h * 0.75 + h / 3 * math.sin(k * math.pi / 6), h / 2 - h / 3 * math.cos(k * math.pi / 6)
    star = lambda i, r: (cx + r * math.sin(i * math.pi / 5), cy - r * math.cos(i * math.pi / 5))
    draw.polygon([star(i, h / 18 * (1 if i % 2 == 0 else 0.381966)) for i in range(10)], fill="#FFCC00")
flag.resize((600, 400), Image.LANCZOS).save(out / "eu.png")
photo = Image.open(root / "public/team/phu-nguyen.jpg")
w = photo.width
photo.crop((0, 40, w, 40 + w)).save(out / "photo.jpeg", quality=95)
fund = root / "public/funding"
Image.open(fund / "EUF-MX-Logo.png").convert("RGBA").save(out / "fmx.png")
Image.open(next(fund.glob("Hochschule*"))).convert("RGBA").save(out / "hwr.png")
