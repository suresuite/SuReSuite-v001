"""Cut the pictures of the title pages out of the filmed 4K clips.   python3 title-pictures.py <work-dir>
The work dir holds introduction.mp4, use-case-1-short.mp4 and use-case-2-short.mp4 with their voice-*.json."""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

work = Path(sys.argv[1])
# picture: (clip, words of the spoken line, how far into the line, box on the 1280 x 720 page, width / height)
CUTS = {
    "c1": ("introduction", "three use cases", 0.35, (262, 272, 762, 572), 5 / 3),
    "c2": ("use-case-2-short", "no spare capacity", 0.98, (68, 150, 953, 560), 5 / 3),
    "c3": ("use-case-1-short", "rules and limits", 0.98, (640, 128, 1272, 462), 5 / 3),
    "net": ("introduction", "fictional", 0.3, (90, 163, 1192, 588), None),
    "cases": ("use-case-1-short", "In this use case", 0.4, (90, 142, 1192, 562), None),
}
for name, (clip, words, part, box, ratio) in CUTS.items():
    line = next(x for x in json.loads((work / f"voice-{clip}.json").read_text())["lines"] if words in x["text"])
    still = work / f"still-{name}.png"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(line["start"] + (line["end"] - line["start"]) * part),
                    "-i", str(work / f"{clip}.mp4"), "-frames:v", "1", str(still)], check=True)
    cut = Image.open(still).convert("RGB").crop([3 * x for x in box])
    w, h = cut.size
    page = Image.new("RGB", (w, round(w / ratio) if ratio else h), cut.getpixel((w // 2, h - 8)))
    page.paste(cut, (0, 0))
    page.save(work / f"pic-{name}.jpg", quality=95)
    still.unlink()
