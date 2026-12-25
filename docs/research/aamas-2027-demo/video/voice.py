"""Speak a script: voice.py script.md out-dir models-dir. Writes voice.wav and voice.json (one entry per line, with its times)."""
import json, os, re, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

script, out, models = map(Path, sys.argv[1:4])
steps = [[h.strip(), [l.strip() for l in body.splitlines() if l.strip()]] for h, body in
         re.findall(r"^## (.+)\n((?:(?!## ).*\n?)*)", re.sub(r"<!--.*?-->", "", script.read_text(), flags=re.S), flags=re.M)]
voice, speed = os.environ.get("VOICE", "af_heart"), float(os.environ.get("VOICE_SPEED", "1.18"))
tts, rate = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin")), 24000
SAY = {"SuReSuite": "Sure Suite", "Replan": "Re-plan", "replan": "re-plan"}  # how a name is spoken; the subtitle keeps the written form
SLOW, HOLD = 0.93, 0.35  # a line that ends with "(slow)": spoken 7% slower, then the picture stays a little longer
silence = lambda s: np.zeros(int(s * rate), dtype=np.float32)
audio, lines = [silence(0.6)], []
at = lambda: sum(map(len, audio)) / rate
for i, (name, texts) in enumerate(steps):
    for t in texts:
        wait = re.search(r"\(pause ([\d.]+)\)$", t); t = t[:wait.start()].strip() if wait else t  # "(pause 1.5)" at the end: seconds of silence after the line
        slow = t.endswith("(slow)"); t = t.removesuffix("(slow)").strip(); spoken = t
        for name_, sound in SAY.items(): spoken = spoken.replace(name_, sound)
        x, _ = tts.create(spoken, voice=voice, speed=speed * (SLOW if slow else 1), lang="en-us")
        loud = np.flatnonzero(np.abs(x) > 0.01)
        x = x[max(0, loud[0] - 1200): loud[-1] + 2400]
        start = at(); audio.append(x.astype(np.float32)); lines.append(dict(step=i, name=name.split("|")[0].strip(), title=name.split("|")[-1].strip(), text=t, start=round(start, 2), end=round(at(), 2)))
        audio.append(silence(0.18 + (HOLD if slow else 0) + (float(wait[1]) if wait else 0)))
    audio.append(silence(0.2))
audio.append(silence(0.8))
sf.write(out / "voice.wav", np.concatenate(audio) * 0.95, rate)
head = re.search(r"^# (.+)", re.sub(r"<!--.*?-->", "", script.read_text(), flags=re.S), flags=re.M)
json.dump(dict(head=head[1] if head else "", total=round(at(), 2), lines=lines), open(out / "voice.json", "w"), indent=1)
print(f"{at():.1f} s, {sum(len(l['text'].split()) for l in lines)} words, voice {voice}")
