"""Cut the pictures of the title pages out of the filmed 4K clips.   python3 title-pictures.py <work-dir>
The work dir holds platform.mp4, introduction.mp4, use-case-1-short.mp4, use-case-2-short.mp4 and chat.mp4 with their voice-*.json."""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

work = Path(sys.argv[1])
# picture: (clip, words of the spoken line, how far into the line, box on the 1280 x 720 page, width / height)
CUTS = {
    "c1": ("introduction", "Use case 1", 0.95, (258, 210, 950, 588), 350 / 210),
    "c2": ("use-case-2-short", "no spare capacity", 0.98, (64, 104, 964, 644), 350 / 210),
    "c3": ("use-case-1-short", "rules and limits", 0.98, (634, 122, 1280, 462), 350 / 210),
    "p1": ("platform", "web platform", 0.05, (60, 134, 608, 621), 578 / 466),
    "p2": ("introduction", "fictional", 0.3, (258, 210, 1192, 588), 578 / 466),
    "p3": ("use-case-1-short", "In this use case", 0.4, (90, 122, 1192, 570), 578 / 466),
    "p4": ("chat", "ranks the suppliers", 0.95, (150, 116, 1130, 598), 578 / 466),
}
for name, (clip, words, part, box, ratio) in CUTS.items():
    line = next(x for x in json.loads((work / f"voice-{clip}.json").read_text())["lines"] if words in x["text"])
    still = work / f"still-{name}.png"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(line["start"] + (line["end"] - line["start"]) * part),
                    "-i", str(work / f"{clip}.mp4"), "-frames:v", "1", str(still)], check=True)
    cut = Image.open(still).convert("RGB").crop([3 * x for x in box])
    w, h = cut.size
    page = Image.new("RGB", (max(w, round(h * ratio)), max(h, round(w / ratio))), "#ebebeb" if name[0] == "p" else cut.getpixel((w - 12, h - 12)))
    page.paste(cut, ((page.width - w) // 2, 0 if name[0] == "p" else (page.height - h) // 2))
    page.save(work / f"pic-{name}.jpg", quality=95)
    still.unlink()
