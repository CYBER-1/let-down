// The air in an inflatable. The physics is soft/soft.c, compiled to WebAssembly; this file feeds it.

const [PLACE, SPEED, NORMAL, , , TRIANGLES, THREADS, PINS, HOME, SLACK, GAS, ROPE, STAKE, LENGTH, FAR, , , SPINE] = Array.from({ length: 18 }, (_, i) => i);
const BONES = 64, TALL = 3.2;

let machine;
export async function load(from) {
  if (machine) return machine;
  const code = from instanceof ArrayBuffer || ArrayBuffer.isView(from) ? from : await (await fetch(from)).arrayBuffer();
  machine = (await WebAssembly.instantiate(code, {})).instance.exports;
  return machine;
}

const ease = (from, to, x) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

// What the air does to a figure, for how much of it is left (0 to 1)
export const full = (air) => 0.045 + 0.4 * ease(0, 0.22, air) + 0.44 * ease(0.1, 0.55, air) + 0.145 * ease(0.4, 1, air);
export const hold = (air) => 1.5 * ease(0, 0.1, air) + 10 * ease(0.08, 0.35, air) + 60 * ease(0.3, 1, air);
export const bow = (air) => ({ neck: 0.95 * ease(0.86, 0.42, air), waist: 1.45 * ease(0.62, 0.2, air), knees: 0.75 * ease(0.34, 0.06, air) });

export class Soft {
  // lean: which way it bows, 0 = towards you, in radians
  constructor(skin, { weight = 0.1, lean = 0, tall = 2 } = {}) {
    const m = machine, { places, triangles, edges, far = new Uint32Array(0) } = skin, nv = places.length / 3;
    const low = [];
    for (let i = 0; i < nv; i++) if (places[3 * i + 1] < 0.05) low.push(i);
    this.h = m.make(nv, triangles.length / 3, edges.length / 2, low.length, far.length / 2);
    this.nv = nv; this.nt = triangles.length / 3; this.ne = edges.length / 2; this.m = m; this.age = 0; this.bowed = -1; this.tall = tall;
    this.lean = [Math.sin(lean), Math.cos(lean)];
    this.floats(PLACE, nv * 3).set(places);
    this.ints(TRIANGLES, triangles.length).set(triangles);
    this.ints(THREADS, edges.length).set(edges);
    this.ints(FAR, far.length).set(far);
    this.ints(PINS, low.length).set(low);
    const home = this.floats(HOME, low.length * 3);
    low.forEach((v, k) => home.set([places[3 * v], Math.max(0.004, places[3 * v + 1]), places[3 * v + 2]], 3 * k));
    m.sew(this.h, weight);
    this.tie(places);
  }

  floats(what, n) { return new Float32Array(this.m.memory.buffer, this.m.where(this.h, what), n); }
  ints(what, n) { return new Uint32Array(this.m.memory.buffer, this.m.where(this.h, what), n); }
  get places() { return this.floats(PLACE, this.nv * 3); }
  get speeds() { return this.floats(SPEED, this.nv * 3); }
  get normals() { return this.floats(NORMAL, this.nv * 3); }
  get slack() { return this.floats(SLACK, this.nv); }
  get gauge() { const [gas, volume, full, pressure] = this.floats(GAS, 4); return { gas: gas / full, volume: volume / full, pressure }; }

  // Ropes from the shoulders to the lawn, two in front and two behind
  tie(places) {
    const want = [[-0.6, 1.3, 0.1], [0.6, 1.3, 0.1], [-0.35, 1.5, -0.3], [0.35, 1.5, -0.3]], stake = [[-1.05, 0, 0.75], [1.05, 0, 0.75], [-0.85, 0, -1.1], [0.85, 0, -1.1]];
    this.ropes = want.map((w, r) => {
      let best = 0, near = 1e9;
      for (let i = 0; i < this.nv; i++) { const d = Math.hypot(places[3 * i] - w[0], places[3 * i + 1] - w[1], places[3 * i + 2] - w[2]); if (d < near) { near = d; best = i; } }
      const long = Math.hypot(places[3 * best] - stake[r][0], places[3 * best + 1], places[3 * best + 2] - stake[r][2]) * 1.02;
      this.ints(ROPE, 4)[r] = best; this.floats(STAKE, 12).set(stake[r], 3 * r); this.floats(LENGTH, 4)[r] = long;
      return { point: best, stake: stake[r], long };
    });
  }

  // The line of the back for this much air: bends at the knees, the waist and the neck
  back(air) {
    if (Math.abs(air - this.bowed) < 0.002) return;
    this.bowed = air;
    const { neck, waist, knees } = bow(air), t = this.floats(SPINE, (BONES + 1) * 4), step = TALL / BONES, k = this.tall / 2.3;
    let up = 0, on = 0;
    for (let i = 0; i <= BONES; i++) {
      const y = i * step, a = knees * ease(0.12 * k, 0.6 * k, y) + waist * ease(0.55 * k, 1.3 * k, y) + neck * ease(1.35 * k, 1.9 * k, y);
      t[4 * i] = up; t[4 * i + 1] = on; t[4 * i + 2] = Math.sin(a); t[4 * i + 3] = Math.cos(a);
      up += Math.cos(a) * step; on += Math.sin(a) * step;
    }
    this.m.pose(this.h, this.lean[0], this.lean[1]);
  }

  // air: 0 to 1. wind: [x, z] in metres a second
  step(dt, air, wind = [0, 0], parts = 5) {
    this.age += dt;
    this.back(air);
    this.m.step(this.h, dt, parts, full(air), 0.4, 400, wind[0], wind[1], 0.14, 0.12, 3.4, hold(air), 0.6);
  }

  settle(air, seconds, wind = [0, 0]) { for (let i = 0; i < seconds * 60; i++) this.step(1 / 60, air, wind); this.finish(); }
  finish() { this.m.finish(this.h); }
}
