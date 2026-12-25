"""Speak a script: voice.py script.md out-dir models-dir. Writes voice.wav and voice.json (one entry per line, with its times)."""
import json, os, re, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

script, out, models = map(Path, sys.argv[1:4])
steps = [[h.strip(), [l.strip() for l in body.splitlines() if l.strip()]] for h, body in
         re.findall(r"^## (.+)\n((?:(?!## ).*\n?)*)", re.sub(r"<!--.*?-->", "", script.read_text(), flags=re.S), flags=re.M)]
voice, speed = os.environ.get("VOICE", "am_michael"), float(os.environ.get("VOICE_SPEED", "1.25"))
tts, rate = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin")), 24000
SAY = {"SuReSuite": "Sure Suite", "Replan": "Re-plan", "replan": "re-plan", "FIPA": "Feepa", "an LLM": "a language model", "LLM": "language model"}  # how a name is spoken; the subtitle keeps the written form
SLOW, HOLD = 0.93, 0.35  # a line that ends with "(slow)": spoken 7% slower, then the picture stays a little longer
silence = lambda s: np.zeros(int(s * rate), dtype=np.float32)
LEAD, GAP = 1.1, 0.45  # the short break before a part, and the pause after the sentence that leads to it ("> ..." below the heading)
audio, lines = [silence(LEAD)], []
at = lambda: sum(map(len, audio)) / rate
def speak(text, pace=1):
    for name_, sound in SAY.items(): text = text.replace(name_, sound)
    x, _ = tts.create(text, voice=voice, speed=speed * pace, lang="en-us"); loud = np.flatnonzero(np.abs(x) > 0.01)
    return x[max(0, loud[0] - 1200): loud[-1] + 2400].astype(np.float32)
lead = re.search(r"^> (.+)", script.read_text(), flags=re.M)
lead = lead[1].strip() if lead else ""
stay = re.search(r" *\(hold ([\d.]+)\)$", lead)  # the last page has no other lines: it stays on the screen
if stay: lead = lead[:stay.start()]
if lead: audio.append(speak(lead, 0.95))
begin = at(); audio.append(silence(GAP))
for i, (name, texts) in enumerate(steps):
    for t in texts:
        wait = re.search(r" *\(pause ([\d.]+)\)$", t); t = t[:wait.start()] if wait else t  # "(pause 1.5)" at the end: seconds of silence after the line
        pace, hold = (0.88, 0.6) if t.endswith("(slower)") else (SLOW, HOLD) if t.endswith("(slow)") else (1, 0)
        t = re.sub(r" *\(slow(er)?\)$", "", t); start = at(); audio.append(speak(t, pace)); lines.append(dict(step=i, name=name.split("|")[0].strip(), title=name.split("|")[-1].strip(), text=t, start=round(start, 2), end=round(at(), 2)))
        audio.append(silence(0.18 + hold + (float(wait[1]) if wait else 0)))
    audio.append(silence(0.2))
audio.append(silence(float(stay[1]) if stay else 0.45))
sf.write(out / "voice.wav", np.concatenate(audio) * 0.95, rate)
head = re.search(r"^# (.+)", re.sub(r"<!--.*?-->", "", script.read_text(), flags=re.S), flags=re.M)
json.dump(dict(head=head[1] if head else "", total=round(at(), 2), begin=round(begin, 2), lead=lead, lines=lines), open(out / "voice.json", "w"), indent=1)
print(f"{at():.1f} s, {sum(len(l['text'].split()) for l in lines)} words, voice {voice}")
