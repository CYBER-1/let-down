// The yard: who stands where, the blowers, the lights, and the camera that walks along.

import { Scene } from './scene.js';
import { Blower } from './blower.js';
import { figure } from '../figure/people.js';

// Places on the lawn in the order they fill up: [x, z]. Seen from the street, those in the back look out between those in front
const PLACES = [[-1.35, 0.7], [1.35, 0.7], [-3.85, 0.35], [3.85, 0.35], [0, -1.75], [-3.1, -2.05], [3.1, -2.05], [6.35, -0.2], [-6.35, -0.2], [6, -2.6], [-6, -2.6], [8.7, -1.3], [-8.7, -1.3], [9, -3.6], [-9, -3.6], [0, 2.9]];

const spring = (o, k, to, dt, stiff) => { const v = (o.v[k] ??= 0), w = stiff, e = Math.exp(-w * dt), d = o[k] - to, t = (v + w * d) * dt; o.v[k] = (v - w * t) * e; o[k] = to + (d + t) * e; };

export class Yard {
  constructor(canvas, { workers = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)), dots, still = false } = {}) {
    this.scene = new Scene(canvas, dots ? { dots } : {});
    this.stands = new Map(); this.time = 0; this.breeze = [0.25, 0.1]; this.power = 0; this.still = still; this.crew = []; this.wanted = workers;
    this.at = { x: 0, y: 2.05, z: 10.6, tx: 0, ty: 2.1, tz: 0, fov: 0.62, v: {} }; this.goal = { ...this.at }; this.lookAside = [0, 0];
    this.spots = PLACES.map(() => null);
  }

  async build(base = new URL('../', import.meta.url).href) {
    const wasm = await (await fetch(`${base}soft.wasm`)).arrayBuffer();
    await this.scene.build(`${base}house`);
    if (this.wanted) try {
      this.crew = await Promise.all(Array.from({ length: this.wanted }, () => new Promise((ok, no) => {
        const w = new Worker(new URL('./blower.js', import.meta.url), { type: 'module' }), man = { w, busy: false, load: 0, spare: new Map(), wait: new Map(), took: 0 };
        w.onerror = no;
        w.onmessage = ({ data: m }) => { if (m.did === 'start') ok(man); else if (m.did === 'add') { man.wait.get(m.id)?.(m); man.wait.delete(m.id); } else if (m.did === 'step') { man.busy = false; man.took = m.took; for (const [id, out] of m.out) this.arrive(id, out, man); } };
        w.postMessage({ do: 'start', wasm });
      })));
    } catch { this.crew = []; }
    if (!this.crew.length) { this.self = new Blower(); await this.self.start(wasm); }
  }

  arrive(id, out, man) {
    const s = this.stands.get(id); if (!s) return;
    if (s.now && man) man.spare.set(id, s.now);
    s.now = out; s.fresh = true;
  }

  // Has somebody sewn, by the worker with the least to do, who is then known as s.man
  sew(s, job) {
    if (!this.crew.length) return this.self.add(job);
    const man = (s.man = this.crew.reduce((a, b) => (b.load < a.load ? b : a))); man.load++;
    return new Promise((ok) => { man.wait.set(job.id, ok); man.w.postMessage({ do: 'add', ...job }); });
  }
  unpick(id, man) { if (man) { man.load--; man.spare.delete(id); man.w.postMessage({ do: 'drop', id }); } else this.self?.drop(id); }

  // Puts somebody on the lawn, lying flat. Comes back when they are sewn.
  async add(id, design, { spot, air = 0, dust = 0 } = {}) {
    if (this.stands.has(id)) return this.stands.get(id);
    const k = spot ?? this.spots.indexOf(null); if (k < 0) return null;
    this.spots[k] = id;
    const [x, z] = PLACES[k], turn = Math.atan2(-x * 0.45, 9) + ((k * 37) % 7 - 3) * 0.02, s = { id, spot: k, at: [x, z, turn], light: 0, lamp: 0, dust, high: 0.2, mark: 0, ropes: [], air: 0, want: air };
    this.stands.set(id, s);
    const r = await this.sew(s, { id, design, lean: ((k * 53) % 9 - 4) * 0.07 });
    if (this.stands.get(id) !== s) return null;
    s.figure = this.scene.nylon.figure(figure(design), r.skin); s.tie = r.ropes; s.top = r.top; s.now = r.now; s.fresh = true;
    this.settle(s);
    return s;
  }

  remove(id) { const s = this.stands.get(id); if (!s) return; this.spots[s.spot] = null; this.stands.delete(id); this.unpick(id, s.man); if (s.figure) this.scene.nylon.drop(s.figure); }

  // For the picture on a box: has a figure sewn that is not for the lawn, with or without air
  async pose(design, air = 1) {
    const id = `pose ${(this.poses = (this.poses ?? 0) + 1)}`, s = {}, r = await this.sew(s, { id, design, air, flat: air ? 1.4 : 2.4 });
    this.unpick(id, s.man); return { ...r, design, air };
  }
  // The picture: this figure alone before the house. It is drawn on the lawn's own canvas and copied from there to `to`,
  // so only while the garage is shut (`away`) and nobody sees the lawn.
  photo({ design, air, skin, ropes, now }, to, turn = 0) {
    if (!this.away) return false;
    const { scene } = this, h = scene.house, near = h.near, s = { figure: scene.nylon.figure(figure(design), skin), at: [0, 0.7, turn], light: 1, dust: 0, tie: ropes, now, fresh: true };
    this.settle(s); scene.size((2 * to.width) / scene.dots, (2 * to.height) / scene.dots); h.near = 0.8;
    const tall = air ? Math.max(2.35, s.high) + 0.3 : 1.3, far = tall / 2 / Math.tan(0.23);
    scene.aim([0.25, air ? 1.15 : 1.2, 0.8 + far], [0, air ? tall / 2 - 0.12 : 0.18, 0.8], 0.46); scene.draw({ stands: [s], time: 3 + this.poses, wind: this.breeze });
    const g = to.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(scene.canvas, 0, 0, to.width, to.height); scene.nylon.drop(s.figure); h.near = near;
    return true;
  }

  // want: how much air. pace: how fast, in air a second
  air(id, want, pace = 0.42) { const s = this.stands.get(id); if (!s) return; s.want = want; this.send(s, { do: 'tell', id, want, pace }); }
  send(s, m) { if (s.man) s.man.w.postMessage(m); else if (m.do === 'tell') this.self.tell(m.id, m); else if (m.do === 'poke') this.self.poke(m.id, m.at, m.to, m.much); }

  // From the numbers of the physics: height, ropes, head
  settle(s) {
    if (!s.fresh || !s.figure) return; s.fresh = false;
    const o = s.now, n = (o.length - 1) / 7, p = o.subarray(0, 3 * n), [x, z, t] = s.at, cs = Math.cos(t), sn = Math.sin(t);
    this.scene.nylon.move(s.figure, p, o.subarray(3 * n, 6 * n), o.subarray(6 * n, 7 * n)); s.air = o[7 * n];
    let high = 0, top = 0; for (let i = 1; i < p.length; i += 3) if (p[i] > high) { high = p[i]; top = i - 1; }
    s.high = high; s.crest = [p[top] * cs + p[top + 2] * sn + x, high, p[top + 2] * cs - p[top] * sn + z];
    const put = (a, b, c) => [a * cs + c * sn + x, b, c * cs - a * sn + z];
    s.ropes = s.tie.map((r) => { const a = put(p[3 * r.point], p[3 * r.point + 1], p[3 * r.point + 2]), b = put(...r.stake), l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); return [a, b, Math.sqrt(Math.max(0, r.long * r.long - l * l)) * 0.35]; });
  }

  // ---- camera. `room`: the part of the window that no panel covers, [left, top, right, bottom] from 0 to 1.
  // `foot`: how much of the window's height the line at the bottom covers, with one row of signs above it. The camera
  // looks lower when they would not fit, and steps back until the letters on the roof fit too
  frame(room = [0, 0, 1, 1]) { this.room = room; }
  overview(x = 0) {
    const wide = this.aspect > 1, aside = wide ? this.aside ?? 0.75 : 0, y = wide ? 2.35 : 2.2, half = Math.tan(0.3) / Math.min(1, this.aspect), foot = this.foot ?? 0;
    let z = wide ? 11.8 : 9.4, tilt = 0;
    for (; ; z += 0.1) {
      tilt = Math.min(Math.atan(((wide ? 1.9 : 1.75) - y) / z), Math.atan((1 - 2 * foot) * half) - Math.atan(y / (z - 1.62)));
      if (!wide || z > 14.5 || Math.atan((7.45 - y) / (z + 7)) - tilt < Math.atan(0.93 * half)) break;
    }
    this.goal = { ...this.goal, x: x + aside, y, z, tx: x * 0.92 + aside, ty: y + z * Math.tan(tilt), tz: 0, fov: 0.6 }; this.near = null;
  }
  closeup(id) {
    const s = this.stands.get(id); if (!s) return; this.near = id;
    const [x, z] = s.at, [l, t, r, b] = this.room ?? [0, 0, 1, 1], free = Math.min((r - l) * this.aspect * 1.15, (b - t)), top = Math.max(s.high, s.want * 2.3);
    // Room for somebody who is on the way up, and a look from above at somebody who is down
    const tall = Math.max(1.55, Math.min(2.45, top)), low = Math.max(0, Math.min(1, (1.7 - top) / 1.3)), far = (tall + 0.42) / Math.max(0.3, free) / (2 * Math.tan(0.24)), high = far * Math.tan(0.24) * 2;
    this.goal = { ...this.goal, x: x * 0.96 - ((l + r) / 2 - 0.5) * high * this.aspect, y: 0.75 + tall * 0.3 + 1.25 * low, z: z + far, tx: x - ((l + r) / 2 - 0.5) * high * this.aspect, ty: tall * 0.49 * (1 - low) + 0.3 * low + ((t + b) / 2 - 0.5) * high, tz: z, fov: 0.48 };
  }
  jump() { for (const k of ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov']) { this.at[k] = this.goal[k]; this.at.v[k] = 0; } }

  size(w, h) { this.scene.size(w, h); this.aspect = w / h; }

  // One picture. dt in seconds. draw: false moves everything on without drawing
  tick(dt, draw = true) {
    this.time += dt;
    if (this.self) { this.self.step(dt, this.time, this.breeze); for (const [id, s] of this.stands) if (s.figure) this.arrive(id, this.self.look(id, s.now)); }
    else for (const man of this.crew) { man.due = Math.min(0.05, (man.due ?? 0) + dt); if (man.busy || !man.load) continue; man.busy = true; man.w.postMessage({ do: 'step', dt: man.due, time: this.time, breeze: this.breeze, spare: man.spare }, [...man.spare.values()].map((s) => s.buffer)); man.spare = new Map(); man.due = 0; }
    const list = [];
    for (const s of this.stands.values()) { if (!s.figure) continue; this.settle(s); s.light += (s.lamp * (0.35 + 0.65 * Math.min(1, s.air * 1.6)) - s.light) * Math.min(1, dt * 5); list.push(s); }
    if (this.near) this.closeup(this.near);
    const h = this.scene.house; if (h) h.near = (h.near ?? 0) + ((this.near ? 1 : 0) - (h.near ?? 0)) * Math.min(1, dt * 3);
    const g = this.goal, a = this.at;
    for (const k of ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov']) spring(a, k, g[k], dt, 3.4);
    const sway = this.still ? 0 : 1, ex = a.x + this.lookAside[0] * 0.35 + 0.05 * Math.sin(this.time * 0.23) * sway, ey = Math.max(0.35, a.y - this.lookAside[1] * 0.18 + 0.03 * Math.sin(this.time * 0.31) * sway);
    // Tall windows: the camera's angle counts for the narrow side in scene.aim, close views for the height
    const tall = this.aspect < 1, fov = this.near && tall ? 2 * Math.atan(Math.tan(a.fov / 2) * this.aspect) : a.fov;
    this.scene.aim([ex, ey, a.z], [a.tx, a.ty, a.tz], fov);
    if (draw && !this.away) this.scene.draw({ stands: list, time: this.time, wind: this.breeze, open: this.open ?? 1 });
  }

  // Who is under this point of the window? Gives { id, at: point on the figure, to: direction }
  who(px, py) {
    let best = null;
    for (const s of this.stands.values()) {
      if (!s.figure) continue;
      const foot = this.scene.spot([s.at[0], 0, s.at[1]]), head = this.scene.spot([s.at[0], Math.max(0.35, s.high), s.at[1]]); if (foot.behind) continue;
      const half = 0.62 * foot.metre * (s.high < 0.8 ? 1.5 : 1), low = foot.y + 0.35 * foot.metre;
      if (px > foot.x - half && px < foot.x + half && py < low && py > head.y - 0.1 * foot.metre && (!best || s.at[1] > best.s.at[1])) best = { s, x: (px - foot.x) / foot.metre, y: (foot.y - py) / foot.metre };
    }
    if (!best) return null;
    const { s, x, y } = best, t = s.at[2], front = 0.42;
    return { id: s.id, at: [x * Math.cos(t) - front * Math.sin(t), Math.max(0.05, y), x * Math.sin(t) + front * Math.cos(t)], to: [Math.sin(t) * -0.2, 0.05, -1] };
  }
  poke(id, at, to, much = 1) { const s = this.stands.get(id); if (s) this.send(s, { do: 'poke', id, at, to, much }); }

  // The lights of the house: 0 dark, 1 everything on
  lights([windows, one, two, sign, night]) { this.scene.house.power = [windows, one, two, sign, night]; }
}
export { PLACES };
