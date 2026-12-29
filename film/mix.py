"""Mixes the film: the sounds of the page, Gary's voice, and the band, which makes room while he talks.

  python mix.py fx.wav voice.wav music.wav film.wav
"""
import re
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt

RATE, LOUD, TOP = 48000, -15.0, 10 ** (-1.2 / 20)
fx, voice, music = (sf.read(p, always_2d=True)[0] for p in sys.argv[1:4])
n = min(len(fx), len(voice), len(music))
fx, voice, music = fx[:n], voice[:n], music[:n]


def talking(x, rise=.05, fall=.45):
    """0 while nobody talks, 1 while somebody does: quick up, slow down."""
    loud = np.abs(x).max(1)[: n // 48 * 48].reshape(-1, 48).max(1) > .012
    y, now = np.zeros(len(loud)), 0.0
    for i, on in enumerate(loud):
        now += (1 - now) * (1 - np.exp(-.001 / rise)) if on else -now * (1 - np.exp(-.001 / fall))
        y[i] = now
    return np.interp(np.arange(n) / 48, np.arange(len(y)), y)[:, None]


def tamed(x):
    """Nothing above the top: turns down just before a peak and lets go slowly."""
    peak = np.abs(x).max(1)
    want = np.minimum(1, TOP / np.maximum(peak, 1e-9))
    return x * uniform_filter1d(minimum_filter1d(want, 960), 960)[:, None]


def lufs(path):
    said = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=framelog=quiet", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", said)[-1])


talk = talking(voice)
# The band leaves the range of the voice free, not only its loudness
middle = sosfilt(butter(2, [450, 3600], "band", fs=RATE, output="sos"), music, axis=0)
bed = (music - .45 * talk * middle) * (1 - .46 * talk)
film = 1.0 * voice + .92 * bed + .85 * fx * (1 - .25 * talk)
film = sosfilt(butter(2, 28, "high", fs=RATE, output="sos"), film, axis=0)
for _ in range(2):
    sf.write(sys.argv[4], tamed(film).astype(np.float32), RATE, subtype="FLOAT")
    film *= 10 ** ((LOUD - lufs(sys.argv[4])) / 20)
film = tamed(film)
film[-int(.25 * RATE):] *= np.linspace(1, 0, int(.25 * RATE))[:, None]
sf.write(sys.argv[4], film.astype(np.float32), RATE, subtype="PCM_24")
print(f"{lufs(sys.argv[4]):.1f} LUFS, peak {20 * np.log10(np.abs(film).max()):.1f} dBFS, voice {np.sqrt((voice[talk[:, 0] > .9] ** 2).mean()):.3f}, band under it {np.sqrt((bed[talk[:, 0] > .9] ** 2).mean()):.3f}, band alone {np.sqrt((bed[talk[:, 0] < .05] ** 2).mean()):.3f}")
