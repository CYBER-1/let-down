// All sounds are made here, out of noise and a few oscillators. Nothing plays before somebody asks for sound.

export class Noise {
  constructor() { this.on = false; try { this.on = localStorage.getItem('lawn-sound') === 'on'; } catch { /* private window */ } }

  wake() {
    if (!this.on) return false;
    if (!this.a) {
      const a = (this.a = new (window.AudioContext || window.webkitAudioContext)()), n = a.sampleRate * 2, b = (this.hiss = a.createBuffer(1, n, a.sampleRate)), d = b.getChannelData(0);
      let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = 0.97 * last + 0.03 * w; d[i] = w * 0.5 + last * 3; }
      this.out = a.createDynamicsCompressor(); this.out.threshold.value = -16; this.out.ratio.value = 5; this.main = a.createGain(); this.main.gain.value = 0.8; this.main.connect(this.out).connect(a.destination);
    }
    if (this.a.state === 'suspended') this.a.resume();
    return true;
  }
  toggle(n) { this.on = !this.on; try { localStorage.setItem('lawn-sound', this.on ? 'on' : 'off'); } catch { /* private window */ } if (this.on) { this.wake(); this.main.gain.value = 0.8; this.click(); this.blowers(n); this.carol(); } else if (this.a) { this.main.gain.setTargetAtTime(0, this.a.currentTime, 0.05); this.a.suspend?.(); } }

  puff(t, long, { from = 800, to = from, q = 1, loud = 0.3, type = 'bandpass', rise = 0.01 } = {}) {
    const a = this.a, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.hiss; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(f).connect(g).connect(this.main); s.start(t, Math.random()); s.stop(t + long + 0.05);
  }
  tone(t, long, { from = 440, to = from, type = 'sine', loud = 0.2, rise = 0.005 } = {}) {
    const a = this.a, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(this.main); o.start(t); o.stop(t + long + 0.05);
  }
  get t() { return this.a.currentTime + 0.01; }

  click() { if (!this.wake()) return; const t = this.t; this.puff(t, 0.05, { from: 2600, to: 900, q: 2, loud: 0.8 }); this.tone(t, 0.06, { from: 190, to: 90, type: 'square', loud: 0.25 }); this.puff(t + 0.09, 0.04, { from: 3400, q: 3, loud: 0.35 }); }
  // The blowers: a small motor and a lot of air, for as many as stand there
  blowers(n) {
    if (!this.wake() || !n) return; const a = this.a, t = this.t;
    if (!this.hum) { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = (this.hum = a.createGain()), o = a.createOscillator(), og = a.createGain(); s.buffer = this.hiss; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; o.type = 'sawtooth'; o.frequency.value = 118; og.gain.value = 0.035; g.gain.value = 0.0001; s.connect(f).connect(g); o.connect(og).connect(f); g.connect(this.main); s.start(); o.start(); }
    this.hum.gain.cancelScheduledValues(t); this.hum.gain.setTargetAtTime(0.045 + 0.012 * Math.min(8, n), t, 0.9);
  }
  pump(k = 0.5) { if (!this.wake()) return; const t = this.t; this.tone(t, 0.09, { from: 620 + 260 * k, to: 940 + 300 * k, type: 'triangle', loud: 0.1 }); this.puff(t + 0.02, 0.26, { from: 500, to: 1500 + 900 * k, q: 1.2, loud: 0.5 }); this.puff(t + 0.3, 0.2, { from: 1300, to: 420, q: 0.8, loud: 0.2 }); }
  pfft() { if (!this.wake()) return; const t = this.t; this.puff(t, 0.5, { from: 1800, to: 240, q: 1.4, loud: 0.45 }); this.tone(t, 0.42, { from: 210, to: 70, type: 'sawtooth', loud: 0.09 }); }
  sigh(long = 3) { if (!this.wake()) return; const t = this.t; this.puff(t, long, { from: 1500, to: 220, q: 0.7, loud: 0.4, rise: 0.08 }); }
  squeak() { if (!this.wake()) return; const t = this.t, f = 520 + Math.random() * 260; this.tone(t, 0.12, { from: f, to: f * 1.7, type: 'triangle', loud: 0.1 }); this.puff(t, 0.16, { from: 340, to: 200, q: 1, loud: 0.4 }); }
  creak() { if (!this.wake()) return; this.puff(this.t, 0.14, { from: 900, to: 500, q: 5, loud: 0.3 }); }
  paper() { if (!this.wake()) return; const t = this.t; this.puff(t, 0.12, { from: 4200, to: 2500, q: 0.7, loud: 0.16 }); this.puff(t + 0.1, 0.16, { from: 3000, to: 5200, q: 0.7, loud: 0.12 }); }
  unplug() { if (!this.wake()) return; const t = this.t; this.tone(t, 0.07, { from: 320, to: 120, type: 'square', loud: 0.2 }); this.puff(t, 0.06, { from: 1800, q: 1, loud: 0.6 }); this.hum?.gain.setTargetAtTime(0.03, t, 1.2); }
  sew() { if (!this.wake()) return; const t = this.t; for (let i = 0; i < 22; i++) this.puff(t + i * 0.055, 0.03, { from: i % 2 ? 1700 : 1100, q: 3, loud: 0.26 }); }
  thump() { if (!this.wake()) return; const t = this.t; this.tone(t, 0.2, { from: 120, to: 48, loud: 0.5 }); this.puff(t, 0.12, { from: 420, to: 160, q: 0.8, loud: 0.5 }); }
  roll() { if (!this.wake()) return; const t = this.t; for (let i = 0; i < 11; i++) this.puff(t + i * 0.042, 0.05, { from: 700 - i * 25, q: 2, loud: 0.3 }); this.tone(t + 0.46, 0.16, { from: 90, to: 50, loud: 0.4 }); }
  cheer() { if (!this.wake()) return; const t = this.t; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.chip(t + i * 0.09, i === 3 ? 0.42 : 0.1, f)); }
  // Gary, heard through a fence: one low hum for a word
  mumble(text) { if (!this.wake()) return; let t = this.t; text.split(/\s+/).slice(0, 16).forEach((w, i, l) => { const f = 92 + ((w.length * 13) % 24) - (i / l.length) * 14, long = 0.07 + Math.min(0.1, w.length * 0.013); this.tone(t, long, { from: f * 1.08, to: f * 0.94, type: 'sawtooth', loud: 0.055, rise: 0.015 }); this.puff(t, long, { from: 420 + (w.charCodeAt(0) % 9) * 40, q: 4, loud: 0.1, rise: 0.015 }); t += long + 0.045 + (/[.,]$/.test(w) ? 0.17 : 0); }); }

  // The kind of chip that sits in a greeting card. "Deck the Halls", a Welsh tune of the 16th century
  chip(t, long, f) { const a = this.a, o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.05, t); g.gain.setValueAtTime(0.05, t + long * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(this.main); o.start(t); o.stop(t + long + 0.02); }
  carol() {
    if (!this.wake()) return; const D = { F: 698.46, G: 783.99, A: 880, B: 932.33, C: 1046.5, c: 523.25, d: 587.33, e: 659.25, D: 1174.66 }, one = 'C3 B1 A2 G2 F2 G2 A2 F2 G1 A1 B1 G1 A3 G1 F2 e2 F4', b = 0.13; let t = this.t + 0.4;
    for (const s of `${one}`.split(' ')) { const long = +s[1] * b; this.chip(t, long * 0.92, D[s[0]] / 1); t += long; }
  }
}
