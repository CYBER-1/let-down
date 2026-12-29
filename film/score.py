"""The music of the film: "Deck the Halls", an old Welsh tune, for a small band that has to be blown up first.

  python score.py events.json music.wav <VSCO-2-CE> <VCSL>

The band spins up with the blowers, droops when somebody lies on the snow, goes up a step with every stroke of the pump,
plays softly in the morning, and runs out of air when the plug is pulled."""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

from band import BOOK, RATE, Band, Page, midi

LONG = 94
events = json.loads(Path(sys.argv[1]).read_text())
BOOK["bells"] = ("vcsl", "Idiophones/Struck Idiophones/Glockenspiel", "", 1, "rings", -.30, .35)
band = Band({"vsco": sys.argv[3], "vcsl": sys.argv[4]}, str(Path(sys.argv[2]).with_name("tuning.json")))

A1 = "C5 1.5 Bb4 .5 A4 1 G4 1 F4 1 G4 1 A4 1 F4 1"
A2 = "G4 .5 A4 .5 Bb4 .5 G4 .5 A4 1.5 G4 .5 F4 1 E4 1 F4 2"
B1 = "G4 1.5 A4 .5 Bb4 1 G4 1 A4 1.5 Bb4 .5 C5 1 G4 1"
B2 = "A4 .5 B4 .5 C5 1 D5 .5 E5 .5 F5 1 E5 1 D5 1 C5 2"
A3 = "D5 .5 D5 .5 D5 .5 D5 .5 C5 1.5 Bb4 .5 A4 1 G4 1 F4 2"
# One chord a beat: the lowest note, then what the others play above it
F, C7, Bb, CC, G7, FC, DM, GM, AS = ("F2", "A3 C4 F4"), ("C2", "Bb3 C4 E4"), ("Bb1", "Bb3 D4 F4"), ("C2", "G3 C4 E4"), ("G1", "B3 D4 F4"), ("C2", "A3 C4 F4"), ("D2", "A3 D4 F4"), ("G1", "Bb3 D4 G4"), ("A1", "C#4 E4 G4")
CHORDS = {A1: [F, F, F, C7, F, C7, F, F], A2: [C7, C7, F, F, FC, C7, F, F], B1: [C7, C7, C7, C7, F, F, F, C7], B2: [F, CC, G7, F, CC, G7, CC, C7], A3: [Bb, Bb, F, F, FC, C7, F, F]}


def tune(text):
    parts, at = text.split(), 0.0
    for name, long in zip(parts[::2], map(float, parts[1::2])):
        yield at, long, midi(name)
        at += long


class Player:
    """Writes one stretch of music: `at` where it begins, `beat` seconds a beat, `up` semitones higher."""

    def __init__(self, page, at, beat, up=0, loud=1.0):
        self.page, self.at, self.beat, self.up, self.loud = page, at, beat, up, loud
        self.wobble = np.random.default_rng(round(at * 100))

    def one(self, name, when, pitch, long, strength=.6, level=1.0, slide=0.0, soft=0.0):
        side, far = BOOK[name][5], BOOK[name][6]
        late = self.wobble.normal(0, .005)
        self.page.put(band.note(name, pitch + self.up, long * self.beat, strength, slide, soft), self.at + when * self.beat + late, level * self.loud, side, far)

    def lead(self, text, name, start=0.0, high=0, level=1.0, short=.92, strength=.62, grace=False):
        for k, (at, long, pitch) in enumerate(tune(text)):
            accent = .08 if at % 2 == 0 else 0
            self.one(name, start + at, pitch + high, long * short, strength + accent, level, slide=-.9 if grace and long >= 1.5 else 0)
            if grace and long == 1 and k % 3 == 2:
                self.one(name, start + at - .12, pitch + high + 2, .1, .4, level * .5)

    def oompah(self, text, start=0.0, level=1.0, thin=False, beats=None):
        for k, (low, above) in enumerate(CHORDS[text][:beats]):
            root = midi(low)
            if k % 2 == 0:
                if not thin:
                    self.one("tuba short", start + k, root + (12 if root < 30 else 0), .7, .62, .95 * level)
                self.one("bass", start + k, root + (12 if root < 28 else 0), .8, .6, (1.0 if thin else .7) * level)
            else:
                for i, n in enumerate(above.split()):
                    self.one("violas pizz", start + k + .012 * i, midi(n), .4, .55, .5 * level)
                    if not thin:
                        self.one("clarinet short" if i else "bassoon short", start + k, midi(n) - (0 if i else 0), .3, .5, .34 * level)
                        self.one("piano", start + k + .006 * i, midi(n), .28, .5, .42 * level)

    def bells(self, start, beats, level=1.0, each=.5):
        for k in range(int(beats / each)):
            jingle(self.page, self.at + (start + k * each) * self.beat, (.30 if k % 2 else .55) * level * self.loud)

    def chord(self, when, names, long, level=1.0, strength=.7):
        for i, n in enumerate(names.split()):
            for who, much in (("horn", .5), ("clarinet", .45), ("piano", .6)):
                self.one(who, when, midi(n), long, strength, much * level)


JINGLES = [sf.read(p, dtype="float32", always_2d=True) for p in sorted(Path(sys.argv[4]).rglob("Sleigh Bells/*.wav"))[:4]]


def jingle(page, at, level):
    x, rate = JINGLES[int(at * 977) % len(JINGLES)]
    x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]
    k = np.arange(0, min(len(x), int(rate * .5)) - 2, rate / RATE)
    i = k.astype(int)
    y = x[i] + (x[i + 1] - x[i]) * (k - i)[:, None].astype(np.float32)
    page.put(y * np.exp(-np.arange(len(y)) / RATE / .13)[:, None].astype(np.float32) * .32, at, level, -.2, .25)


def bend(sound, speed):
    """Plays a sound at a changing speed, as a record player does: `speed` holds one number a sample."""
    at = np.cumsum(speed) - speed[0]
    i = np.minimum(at.astype(np.int64), len(sound) - 2)
    f = (at - i).astype(np.float32)[:, None]
    return (sound[i] * (1 - f) + sound[i + 1] * f) * (at < len(sound) - 2)[:, None]


def when(what, *start, after=0.0):
    return next(t for t, w, *a in events if w == what and t >= after and all(str(x).startswith(s) for x, s in zip(a, start)))


def lay(out, sound, at, level=1.0):
    i, n = round(at * RATE), min(len(sound), len(out) - round(at * RATE))
    out[i:i + n] += sound[:n] * level


def curve(seconds, points):
    t = np.arange(int(seconds * RATE)) / RATE
    x = np.interp(t, [p[0] for p in points], [p[1] for p in points])
    return np.convolve(np.pad(x, 2400, "edge"), np.ones(4801) / 4801, "valid")[:len(t)]


out = np.zeros((LONG * RATE, 2), np.float32)
start, dad, wind = when("lights"), when("press", "Dad"), when("press", "Tell Gary")

# 1. The blowers start, and the band is blown up with everybody else. Then the first half of the tune, over the wide view.
beat, spin = .435, 2.45
s = Page(16)
p = Player(s, 0, beat)
p.lead(A2, "clarinet", -4, 0, .9, grace=True); p.oompah(A2, -4); p.bells(-4, 8, .8)          # its last bar is the run-up
down = 4 * beat
p.at = down - 4 * beat
p = Player(s, down, beat)
p.lead(A1, "clarinet", 0, 0, 1.0, grace=True); p.lead(A1, "bells", 0, 12, .30, .9, .5); p.oompah(A1); p.bells(0, 8)
p.lead(A2, "muted trumpet", 8, 0, .78, .7, .7); p.lead(A2, "bells", 8, 12, .34, .9, .5); p.oompah(A2, 8); p.bells(8, 8)
p.lead(A1, "clarinet", 16, 0, .55, .8, .45); p.oompah(A1, 16, .75, thin=True)
music = s.sum(1.0)
length = dad + 1.5 - start - .45
speed = curve(length, [(0, .30), (.25, .32), (spin - .3, .97), (spin, 1.0), (dad - start - .45, 1.0), (dad + 1.5 - start - .45, .34)])
first = bend(music, speed) * np.minimum(1, np.minimum(np.arange(len(speed)) / RATE / .35, (length - np.arange(len(speed)) / RATE) / .7))[:, None].astype(np.float32)
lay(out, first, start + .45)
print(f"the tune begins at {start + .45 + np.argmax(np.cumsum(speed) / RATE >= down) / RATE:.2f}")

# 2. Somebody lies on the snow. A bassoon says what it thinks of that.
s = Page(10)
p = Player(s, .1, .60, -12)
p.lead("Ab4 .5 Ab4 .5 G4 .5 G4 .5 F4 2.4", "bassoon", 0, 12, .8, .95, .5)
p.one("tuba short", 4.6, midi("F2") + 12, .8, .6, .9)
lay(out, s.sum(1.0)[:int(5 * RATE)], dad + 2.1)

# 3. "Bought the roller." Hope, on tiptoe. Every stroke of the pump lifts the band a step.
typed = when("key", after=wind + 2)
s = Page(14)
beat = .435
p = Player(s, 0, beat, 0, .8)
p.oompah(A1, 0, .8, thin=True, beats=8); p.lead(A1, "clarinet short", 0, 0, .55, .5, .5)
lay(out, s.sum(.9)[:int(4.6 * RATE)], typed + .1, .8)
strokes = [t for t, w, *a in events if w == "press" and a and a[0] == ".step"]
for k, t in enumerate(strokes):
    s = Page(3)
    p = Player(s, 0, beat, 2 * k)
    p.chord(0, "F3 A3 C4 F4", .85, .8); p.one("tuba short", 0, midi("F2"), .8, .7, 1.0); p.one("glockenspiel", 0, midi("F5"), 1, .5, .4)
    for i, n in enumerate(("C5", "F5", "A5")):
        p.one("xylophone", .35 + i * .22, midi(n), .2, .55, .4)
    lay(out, s.sum(1.0), t + .02, .8)
s = Page(10)
p = Player(s, 0, beat, 4)
p.lead(A3, "clarinet", 0, 0, .95, grace=True); p.lead(A3, "bells", 0, 12, .3, .9, .5); p.oompah(A3); p.bells(0, 8, .8)
shut = when("press", "#box .shut")
lay(out, s.sum(1.0), strokes[-1] + 2.2 * beat, .85)

# 4. Lucia. A sewing machine, a run upwards, and there she is.
sew, blow = when("sew"), when("blowers", after=when("sew"))
s = Page(8)
p = Player(s, 0, .435, 5, .9)
p.oompah(B1, 0, .8, thin=True, beats=8); p.lead(B1, "clarinet", 0, -12, .6, .8, .5)
begin = strokes[-1] + 10.2 * beat
stay = max(0.0, sew - begin)
part = s.sum(1.0)[:int(stay * RATE)]
part[-3000:] *= np.linspace(1, 0, min(3000, len(part)))[:, None].astype(np.float32) if len(part) >= 3000 else 1
lay(out, part, begin, .75)
s = Page(4)
p = Player(s, 0, 1.0, 5)
steps = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]
for i, k in enumerate(steps):
    p.one("xylophone", (blow - sew) * i / len(steps), midi("F4") + k, .06, .4 + .02 * i, .42)
    p.one("violins pizz", (blow - sew) * i / len(steps), midi("F4") + k, .06, .4 + .02 * i, .3)
lay(out, s.sum(.8), sew)
s = Page(14)
p = Player(s, 0, .435, 5)
p.lead(A1, "muted trumpet", 0, 0, .8, .85, .75); p.lead(A1, "clarinet", 0, 4, .5, .9, .5); p.lead(A1, "bells", 0, 12, .3, .9, .5); p.oompah(A1); p.bells(0, 8)
p.one("tuba short", 8, midi("F2"), .8, .7, 1); p.chord(8, "F3 A3 C4 F4", .7, .8); p.one("glockenspiel", 8, midi("F6"), 1, .6, .4)
morning = when("morning")
part = s.sum(1.0)[:int((morning - blow + .8) * RATE)]
part[-int(.7 * RATE):] *= np.linspace(1, 0, int(.7 * RATE))[:, None].astype(np.float32)
lay(out, part, blow + .05)

# 5. Seven in the morning. A music box, a harp, and footsteps.
paper, over = when("paper", after=morning), when("press", "#board .shut")
s = Page(26)
b = .60
p = Player(s, 0, b, 0, .85)
at = 0
for text in (A1, A2, B1, B2, A1, A3):
    p.lead(text, "bells", at, 12, .42, .9, .45)
    if text in (B1, B2, A3):
        p.lead(text, "clarinet", at, 0, .42, .95, .4)
    for k, (low, above) in enumerate(CHORDS[text]):
        if k % 2 == 0:
            p.one("bass", at + k, midi(low) + (12 if midi(low) < 28 else 0), .9, .45, .6)
            p.one("harp", at + k, midi(low) + 12, 1.6, .45, .45)
        for i, n in enumerate(above.split()):
            p.one("harp", at + k + (.33 * i if k % 2 else .5 + .02 * i), midi(n), 1.0, .38, .26)
    at += 8
part = s.sum(1.3)[:int((over - paper + .9) * RATE)]
part[-int(1.2 * RATE):] *= np.linspace(1, 0, int(1.2 * RATE))[:, None].astype(np.float32)
lay(out, part, paper + .1, .9)

# 6. Tom. The same tune, slowly, and lower. It ends on one long chord, and that chord is what the plug lets out.
tom, pull, dark = when("press", "Tom"), when("unplug"), when("dark")
s = Page(24)
b = .86
p = Player(s, 0, b, 0, .9)
low = "G4 1.5 A4 .5 Bb4 1 G4 1 A4 1.5 Bb4 .5 C5 1 G4 1 A4 .5 B4 .5 C5 1 D5 .5 C5 .5 Bb4 2"
p.lead(low, "clarinet", 0, -5, .9, .97, .42)
for k, (bass, names) in enumerate((("Eb3", "Bb3 D4 G4"), ("D3", "Bb3 D4 G4"), ("C3", "Ab3 C4 Eb4"), ("Bb2", "Bb3 D4 F4"), ("Ab2", "Ab3 C4 Eb4"), ("Bb2", "Bb3 D4 F4"))):
    p.one("cellos", 2 * k, midi(bass), 1.95, .35, .5, soft=.25)
    for i, n in enumerate(names.split()):
        p.one("harp", 2 * k + .34 * i, midi(n), 1.8, .4, .42)
        p.one("violas", 2 * k, midi(n), 1.95, .3, .22, soft=.4)
part = s.sum(1.5)[:int((pull - tom - .25) * RATE)]
part[-int(.5 * RATE):] *= np.linspace(1, 0, int(.5 * RATE))[:, None].astype(np.float32)
lay(out, part, tom + .2, .95)
s = Page(12)
p = Player(s, 0, 1.0)
for name, notes, much in (("horn", "Bb2 F3", .6), ("clarinet", "D4 G4", .6), ("violas", "Bb3 D4", .5), ("cellos", "Eb2 Bb2", .7), ("bassoon", "Eb3", .7), ("muted trumpet", "Bb4", .35)):
    for n in notes.split():
        p.one(name, 0, midi(n), 8.0, .6, much)
hold = 6.2
speed = curve(hold, [(0, 1.0), (.35, 1.0), (hold, .22)])
part = bend(s.sum(1.2), speed) * np.linspace(1, 0, int(hold * RATE))[:, None].astype(np.float32) ** .7
lay(out, part, pull + .05, .95)
s = Page(4)
Player(s, 0, 1).one("tuba short", 0, midi("Eb2"), .9, .5, .9)
lay(out, s.sum(1.2), pull + hold - .15)

# 7. The lights go out. Somebody inside still hums it.
s = Page(8)
p = Player(s, 0, .5, 0, .9)
p.lead("G4 .5 A4 .5 Bb4 .5 G4 .5 A4 1.5 G4 .5 F4 1.2 E4 1.4 F4 3", "bells", 0, 12, .5, .95, .4)
p.one("harp", 0, midi("C3"), 2, .4, .4); p.one("harp", 2, midi("F3"), 2, .4, .4); p.one("harp", 4, midi("C3"), 1.4, .4, .4); p.one("harp", 6.6, midi("F2"), 3, .45, .6); p.one("harp", 6.65, midi("C4"), 3, .35, .4); p.one("harp", 6.7, midi("A4"), 3, .35, .4)
lay(out, s.sum(1.6), dark + 1.0, 1.55)

out *= .5 / np.abs(out).max()
sf.write(sys.argv[2], out, RATE)
print(f"{sys.argv[2]}: {LONG} s, tuned {len(band.players)} instruments")
