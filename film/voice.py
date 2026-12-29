"""Gary's voice in the film: every line he says, spoken by Kokoro (Apache 2.0) and laid where the film has it.

  python voice.py events.json voice.wav <folder with kokoro-v1.0.onnx and voices-v1.0.bin>
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

RATE, LONG = 48000, 94
SPEED = {"Tomorrow’s not air. Tomorrow’s wind.": 0.84, "Hard letter. Good letter.": 0.82, "Seven feet of Lucia. Subtle.": 0.86, "Looking’s free. So is wind.": 0.86}
events, out, models = json.loads(Path(sys.argv[1]).read_text()), sys.argv[2], Path(sys.argv[3])
kept = Path(out).parent / "lines"
kept.mkdir(exist_ok=True)
voice = None


def speak(text):
    """One line, a little deeper than the one voice and a little drier than the other."""
    global voice
    speed = SPEED.get(text, 0.92)
    file = kept / (hashlib.sha1(f"{speed} {text}".encode()).hexdigest()[:16] + ".wav")
    if not file.exists():
        from kokoro_onnx import Kokoro
        voice = voice or Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
        style = 0.5 * voice.get_voice_style("am_santa") + 0.5 * voice.get_voice_style("am_onyx")
        x, rate = voice.create(text.replace("’", "'").replace("“", "").replace("”", ""), voice=style, speed=speed, lang="en-us")
        sf.write(file, x, rate)
    x, rate = sf.read(file)
    loud = np.flatnonzero(np.abs(x) > 0.01)
    x = resample_poly(x[max(0, loud[0] - 200):loud[-1] + 2400], RATE // 1000, rate // 1000)
    x = sosfilt(butter(2, 95, "high", fs=RATE, output="sos"), x)
    x = x + 0.35 * sosfilt(butter(2, [2200, 5200], "band", fs=RATE, output="sos"), x)
    # Evens out loud and soft words
    level = np.sqrt(np.maximum(1e-7, sosfilt(butter(1, 7, fs=RATE, output="sos"), x * x)))
    x = x * (level + 0.02) ** -0.35
    return x * 0.105 / np.sqrt(np.mean(x[np.abs(x) > 0.02 * np.abs(x).max()] ** 2))


track, before = np.zeros((LONG * RATE, 2)), None
said = [(t, a[0]) for t, what, *a in events if what == "say"]
for (t, text), after in zip(said, [s[0] for s in said[1:]] + [LONG]):
    x = speak(text)
    k, n = round((t + 0.12) * RATE), len(x)
    track[k:k + n] += (x * [[0.86], [1.0]]).T[: LONG * RATE - k]
    end = t + 0.12 + n / RATE
    print(f"{t:6.2f} to {end:6.2f}{'  TOO LONG by %.2f' % (end - after) if end > after else ''}  {text}")
sf.write(out, track.astype(np.float32), RATE)
