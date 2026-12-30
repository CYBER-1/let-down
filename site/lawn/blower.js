// The blowers: sews figures and moves the air in them. Runs in a worker, several figures each; for films and for
// browsers without module workers the page calls the same class itself.

import { figure } from '../figure/people.js';
import { skin } from '../figure/mesh.js';
import { load, Soft } from '../figure/soft.js';

export class Blower {
  figures = new Map();
  start(wasm) { return load(wasm); }

  // Sews one. It lies flat on the snow at first, unless it comes with air.
  add({ id, design, lean = 0, flat = 2.2, air = 0 }) {
    const shape = figure(design), s = skin(shape), soft = new Soft(s, { tall: shape.top, lean });
    soft.settle(air, flat);
    this.figures.set(id, { soft, air, want: air, pace: 0.5, wind: Math.random() * 9 });
    return { id, skin: { places: s.places, normals: s.normals, triangles: s.triangles }, ropes: soft.ropes, top: shape.top, now: this.look(id) };
  }

  drop(id) { this.figures.delete(id); }

  // want: the air it should have. pace: how much of it moves in a second
  tell(id, { want, pace, now }) { const f = this.figures.get(id); if (!f) return; if (want !== undefined) f.want = want; if (pace) f.pace = pace; if (now !== undefined) f.air = now; }

  // Somebody pokes it at a point, from a direction
  poke(id, [x, y, z], [dx, dy, dz], much = 1) {
    const f = this.figures.get(id); if (!f) return;
    const p = f.soft.places, v = f.soft.speeds;
    for (let i = 0; i < p.length; i += 3) {
      const d = Math.hypot(p[i] - x, p[i + 1] - y, p[i + 2] - z); if (d > 0.5) continue;
      const k = (1 - d / 0.5) ** 2 * 5.5 * much; v[i] += dx * k; v[i + 1] += dy * k; v[i + 2] += dz * k;
    }
  }

  look(id, spare) {
    const { soft, air } = this.figures.get(id), n = soft.nv, out = spare?.length === 7 * n + 1 ? spare : new Float32Array(7 * n + 1);
    out.set(soft.places); out.set(soft.normals, 3 * n); out.set(soft.slack, 6 * n); out[7 * n] = air;
    return out;
  }

  // Moves everybody on by dt seconds, in equal small steps
  step(dt, time, breeze, parts = 5) {
    const n = Math.max(1, Math.round(dt * 60)), h = dt / n;
    for (const f of this.figures.values()) {
      for (let i = 0; i < n; i++) {
        const t = time + i * h + f.wind, d = f.want - f.air; f.air += Math.sign(d) * Math.min(Math.abs(d), f.pace * h);
        f.soft.step(h, f.air, [breeze[0] + 0.55 * Math.sin(t * 0.9) + 0.3 * Math.sin(t * 2.3), breeze[1] + 0.4 * Math.sin(t * 0.7 + 1)], parts);
      }
      f.soft.finish();
    }
  }
}

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  const all = new Blower();
  let parts = 5, slow = 0;
  onmessage = async ({ data: m }) => {
    if (m.do === 'start') { await all.start(m.wasm); postMessage({ did: 'start' }); }
    else if (m.do === 'add') { const r = all.add(m); postMessage({ did: 'add', ...r }, [r.now.buffer]); }
    else if (m.do === 'step') {
      const t0 = performance.now(), out = [];
      all.step(m.dt, m.time, m.breeze, parts);
      const took = performance.now() - t0;
      // On a slow machine: fewer inner steps before fewer pictures
      slow = slow * 0.95 + (took > 13 * Math.max(1, m.dt * 60) ? 0.05 : 0);
      if (slow > 0.6 && parts > 3) { parts--; slow = 0; }
      for (const id of all.figures.keys()) out.push([id, all.look(id, m.spare?.get(id))]);
      postMessage({ did: 'step', out, took }, out.map((o) => o[1].buffer));
    } else if (m.do === 'tell') all.tell(m.id, m);
    else if (m.do === 'poke') all.poke(m.id, m.at, m.to, m.much);
    else if (m.do === 'drop') all.drop(m.id);
  };
}
