"""Write script.md from slides.json and the beat times of the clips: make_script.py clips-dir"""
import json, sys
from pathlib import Path

here, clips = Path(__file__).parent, Path(sys.argv[1])
T = json.load(open(here / "slides.json"))
rows, at = [], 0
def part(title, who, seconds, body):
    global at
    rows.append(f"## {at // 60}:{at % 60:02d} – {(at + seconds) // 60}:{(at + seconds) % 60:02d} · {title}\n\n*{who}*\n\n{body}\n")
    at += seconds
def lines(s): return "\n\n".join(s.split("\n"))
part("1. Introduction", "Your camera, large", 25, lines(T["intro"]))
part("2. Technology", "Figure 1 of the paper, your camera small", 30, lines(T["tech"]))
for uc, name in (("uc1", "3. Use case 1: supplier disruption"), ("uc2", "4. Use case 2: disruption signal"), ("uc3", "5. Use case 3: business as usual")):
    beats = json.load(open(clips / f"{uc}.json"))
    mode = "live run, waiting time sped up" if uc == "uc3" else "replay of a recorded run"
    part(name, f"Clip, {mode}, your voice", round(beats[-1]["to"]), "\n\n".join(f"**{int(b['from'] // 60)}:{int(b['from'] % 60):02d}** {b['voice']}" for b in beats))
part("6. Project Intelligence", "Your screen recording, your voice", 30, lines(T["pi"]))
part("7. Closing", "Your camera, large", 20, lines(T["close"]))
(here / "script.md").write_text("# Script of the demonstration video\n\nThe times inside a use case count from the start of its clip. Total: "
    f"{at // 60}:{at % 60:02d}; the limit is 5:00.\n\n" + "\n".join(rows))
print(at, "seconds,", len(" ".join(rows).split()), "words")
