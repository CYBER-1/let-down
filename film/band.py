"""A small orchestra of recorded notes. The recordings are the VS Chamber Orchestra: Community Edition and the Versilian
Community Sample Library, both by Versilian Studios and in the public domain (CC0):
    https://github.com/sgossner/VSCO-2-CE
    https://github.com/sgossner/VCSL
A note is taken from the nearest recording, tuned, started exactly on time, and damped when it is over."""
import json
import re
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 48000
STEPS = dict(zip("C C# D D# E F F# G G# A A# B".split(), range(12)))
FLAT = {"Db": "C#", "Eb": "D#", "Gb": "F#", "Ab": "G#", "Bb": "A#"}

# name: library, folder, only files with this in their name, what to add to the octave in the name, way of playing
# (struck: rings until it is damped, rings: is never damped, held: a tone as long as it is wanted), from left (-1) to right (1), far away
BOOK = {
    "bass": ("vsco", "Strings/Solo Contrabass/Pizz", "", 1, "struck", .25, .20), "cellos pizz": ("vsco", "Strings/Cello Section/pizzT", "", 1, "struck", .35, .30),
    "violas pizz": ("vsco", "Strings/Viola Section/pizz", "", 1, "struck", .10, .30), "violins pizz": ("vsco", "Strings/Violin Section/Pizz", "", 1, "struck", -.40, .30),
    "violins": ("vsco", "Strings/Violin Section/susVib", "", 1, "held", -.40, .40), "violins trem": ("vsco", "Strings/Violin Section/Trem", "", 1, "held", -.40, .40),
    "violas": ("vsco", "Strings/Viola Section/susvib", "", 1, "held", .10, .40), "cellos": ("vsco", "Strings/Cello Section/susvib", "", 1, "held", .35, .40),
    "clarinet": ("vsco", "Woodwinds/Clarinet/susLong", "", 1, "held", -.12, .22), "clarinet short": ("vsco", "Woodwinds/Clarinet/stac", "", 1, "struck", -.12, .22),
    "bassoon": ("vsco", "Woodwinds/Bassoon/vib", "", 1, "held", .18, .22), "bassoon short": ("vsco", "Woodwinds/Bassoon/stac", "", 1, "struck", .18, .22),
    "flute short": ("vsco", "Woodwinds/Flute/stac", "", 1, "struck", -.25, .28), "flute": ("vsco", "Woodwinds/Flute/susvib", "", 1, "held", -.25, .28),
    "tuba short": ("vsco", "Brass/Tuba/stac", "", 1, "struck", .45, .35), "horn": ("vsco", "Brass/F Horn/sus", "", 1, "held", .30, .45), "horn short": ("vsco", "Brass/F Horn/stac", "", 1, "struck", .30, .45),
    "muted trumpet": ("vsco", "Brass/Trumpet/straightM-sus", "", 1, "held", .30, .30),
    "harp": ("vsco", "Strings/Harp", "", 0, "struck", -.55, .32), "glockenspiel": ("vsco", "Percussion/Glock", "", 1, "rings", -.30, .35), "xylophone": ("vsco", "Percussion/Xylo", "", 1, "rings", .38, .22), "marimba": ("vsco", "Percussion/Marimba", "", 1, "rings", .30, .28),
    "vibraphone": ("vcsl", "Idiophones/Struck Idiophones/Vibraphone/Soft Mallets", "", 1, "struck", -.28, .28), "piano": ("vcsl", "Chordophones/Zithers/Grand Piano, Steinway B/Sus", "", 0, "struck", -.05, .16),
}
NAME = re.compile(r"(?<![A-Za-z])([A-G]#?)(-?\d)(?=[_.])")


def midi(name):
    """'F#4' is 66."""
    step, octave = name[:-1], int(name[-1])
    return STEPS[FLAT.get(step, step)] + 12 * (octave + 1)


def read(path):
    x, rate = sf.read(path, dtype="float32", always_2d=True)
    return (np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]), rate


def tuning(x, rate, wanted, bars):
    """How far a recording is from the note in its name, in semitones."""
    mono = x.mean(1); loud = np.abs(mono); on = int(np.argmax(loud > loud.max() * .15)); part = mono[on + int(.05 * rate):on + int(.65 * rate)]
    if len(part) < rate // 10:
        return 0.0
    n = 1 << 18; power = np.abs(np.fft.rfft(part * np.hanning(len(part)), n)); power /= power.max() + 1e-9; best = (-1.0, 0.0)
    for cents in range(-80, 81, 2):
        f = 440 * 2 ** ((wanted + cents / 100 - 69) / 12); k = [int(round(f * h * n / rate)) for h in range(1, 2 if bars else 7)]
        score = sum(np.sqrt(power[i]) for i in k if i < len(power)); best = max(best, (score, cents / 100))
    return best[1]


class Band:
    def __init__(self, libraries, notes="band-tuning.json"):
        self.libraries, self.file, self.players = {k: Path(v) for k, v in libraries.items()}, Path(notes), {}
        self.known = json.loads(self.file.read_text()) if self.file.exists() else {}

    def player(self, name):
        if name in self.players:
            return self.players[name]
        library, folder, only, up, way, *_ = BOOK[name]; found = []
        for f in sorted((self.libraries[library] / folder).glob("*.wav")):
            note = NAME.search(f.name)
            if not note or only not in f.name:
                continue
            nominal = STEPS[note[1]] + 12 * (int(note[2]) + 1 + up); key = f"{folder}/{f.name}"; layer = re.search(r"_v(?:l)?(\d)", f.name)
            if key not in self.known:
                x, rate = read(f); mono = np.abs(x).max(1); peak = float(mono.max()); on = int(np.argmax(mono > peak * .12)); body = x[on:on + int(.35 * rate)]
                off = tuning(x, rate, nominal, "Percussion" in folder or "Idiophones" in folder); self.known[key] = {"off": off if abs(off) < .5 else 0.0, "on": max(0.0, on / rate - .004), "level": float(np.sqrt((body ** 2).mean()) + 1e-9)}
            k = self.known[key]; found.append({"path": f, "note": nominal + k["off"], "nominal": nominal, "layer": int(layer[1]) if layer else 1, "on": k["on"], "level": k["level"]})
        if not found:
            raise SystemExit(f"no recordings for {name}")
        self.file.write_text(json.dumps(self.known)); layers = sorted({s["layer"] for s in found})
        mean = np.exp(np.mean([np.log(s["level"]) for s in found if s["layer"] == layers[len(layers) // 2]])); self.players[name] = {"found": found, "layers": layers, "mean": mean, "way": way, "turn": 0}; return self.players[name]

    @lru_cache(maxsize=512)
    def sound(self, path):
        return read(path)

    def note(self, name, pitch, long, strength=.6, slide=0.0, soft=0.0):
        """One note as stereo sound. strength 0 to 1; slide: comes from so many semitones away; soft: seconds until it is there."""
        p = self.player(name); want = p["layers"][min(len(p["layers"]) - 1, int(strength * len(p["layers"]) * .999))]; near = [s for s in p["found"] if s["layer"] == want] or p["found"]
        gap = min(abs(s["nominal"] - pitch) for s in near); near = [s for s in near if abs(s["nominal"] - pitch) == gap]; p["turn"] += 1; s = near[p["turn"] % len(near)]
        x, rate = self.sound(s["path"]); step = 2 ** ((pitch - s["note"]) / 12) * rate / RATE; fade = .7 if name == "harp" else {"struck": .10, "rings": 1.2, "held": .13}[p["way"]]; n = int((long + fade) * RATE)
        if p["way"] == "rings":
            n = int((len(x) / rate - s["on"]) * RATE / step * rate / RATE) - 8
        way = np.full(n, step)
        if slide:
            k = min(n, int(.09 * RATE)); way[:k] *= 2 ** (slide * (1 - np.linspace(0, 1, k)) ** 2 / 12)
        at = s["on"] * rate + np.cumsum(way) - step; end = len(x) - 2
        if p["way"] == "held" and at[-1] > end - .25 * rate:                                       # longer than the recording: its steady part once more, the joints blended
            a, b = s["on"] * rate + .9 * rate, end - .35 * rate; loop = max(1.0, b - a); over = .25 * rate; turn = np.where(at > b, (at - b) % loop, -1.0); back = np.where(at > b, a + turn, at)
            y = self.take(x, back); k = np.clip(1 - turn / over, 0, 1) * (turn >= 0); y = y * np.sqrt(1 - k)[:, None] + self.take(x, np.minimum(b + np.maximum(turn, 0), end)) * np.sqrt(k)[:, None]
        else:
            y = self.take(x, np.minimum(at, end)) * (at < end)[:, None]
        g = np.ones(n, np.float32); k = min(n, int(fade * RATE)); g[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; k = min(n, int(max(.003, soft) * RATE)); g[:k] *= np.linspace(0, 1, k) ** (1 if soft else .7)
        own = p["layers"].index(want) / max(1, len(p["layers"]) - 1) if len(p["layers"]) > 1 else .5
        return y * g[:, None] * (.055 / p["mean"] * (.35 + 1.0 * strength) / (.75 + .5 * own))

    @staticmethod
    def take(x, at):
        i = at.astype(np.int64); f = (at - i).astype(np.float32)[:, None]; i = np.clip(i, 1, len(x) - 3); a, b, c, d = x[i - 1], x[i], x[i + 1], x[i + 2]          # a cubic between four points
        return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))


def room(seconds=1.15, seed=4):
    """The echo of a small hall, worked out: single walls first, then a cloud that loses its highs before its lows."""
    n = int(seconds * 1.5 * RATE); t = np.arange(n) / RATE; r = np.random.default_rng(seed); out = np.zeros((n, 2), np.float32)
    for side in (0, 1):
        white = r.standard_normal(n)
        for low, high, fall, much in ((90, 350, 1.15, .8), (350, 1400, 1.0, 1.0), (1400, 5000, .72, .8), (5000, 11000, .42, .45)):
            out[:, side] += much * sosfilt(butter(2, (low, high), "band", fs=RATE, output="sos"), white) * np.exp(-6.9 * t / (seconds * fall))
        out[:, side] *= np.clip((t - .012) / .03, 0, 1)
        for ms, k in ((11 + 3 * side, .55), (19 - 2 * side, .42), (27 + 4 * side, .36), (38 - 3 * side, .26), (53 + 2 * side, .20)):
            out[int(ms * RATE / 1000), side] += k * 6 * (1 if side else -1) ** int(ms)
    return out / np.sqrt((out ** 2).sum(0)).mean()


class Page:
    """An empty stretch of time on which sounds are placed; each goes to the front and, some of it, into the room."""
    def __init__(self, seconds):
        self.front = np.zeros((int(seconds * RATE) + 4 * RATE, 2), np.float32); self.back = np.zeros_like(self.front)

    def put(self, sound, at, level=1.0, side=0.0, far=.2):
        i = int(round(at * RATE)); cut = max(0, -i); sound = sound[cut:]; i = max(0, i); n = min(len(sound), len(self.front) - i)
        if n <= 0:
            return
        if sound.ndim == 1:
            sound = np.stack([sound, sound], 1)
        a = (side + 1) * np.pi / 4; both = sound[:n] * np.array([np.cos(a), np.sin(a)], np.float32) * 1.414 * level; self.front[i:i + n] += both * (1 - far * .5); self.back[i:i + n] += both * far

    def sum(self, seconds=1.15):
        ir = room(seconds); wet = np.stack([fftconvolve(self.back[:, c], ir[:, c])[:len(self.front)] for c in (0, 1)], 1); return self.front + wet.astype(np.float32) * .9
