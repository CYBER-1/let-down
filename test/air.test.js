import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figure } from '../site/figure/people.js';
import { skin } from '../site/figure/mesh.js';
import { load, Soft } from '../site/figure/soft.js';

await load(readFileSync(new URL('../site/soft.wasm', import.meta.url)));
const tall = (s) => { let y = 0; const p = s.places; for (let i = 1; i < p.length; i += 3) y = Math.max(y, p[i]); return y; };

test('an inflatable stands with air in it and lies down without', () => {
  const shape = figure({ body: 'person', hat: 'santa', moustache: true, glasses: true, prop: 'printer' });
  let t = performance.now();
  const s = skin(shape);
  console.log(`sewn in ${(performance.now() - t).toFixed(0)} ms: ${s.places.length / 3} points, ${s.triangles.length / 3} triangles, ${s.edges.length / 2} threads, ${shape.top.toFixed(2)} m`);
  const high = [];
  for (const air of [1, 0.7, 0.5, 0.35, 0.2, 0]) {
    const one = new Soft(s);
    t = performance.now();
    one.settle(air, 6, [0.3, 0.1]);
    high.push(tall(one));
    console.log(`air ${air}: ${high.at(-1).toFixed(2)} m high, ${((performance.now() - t) / 360).toFixed(2)} ms a picture, gas ${one.air.toFixed(2)}`);
    assert.ok([...one.places].every(Number.isFinite));
  }
  assert.ok(high[0] > 0.95 * shape.top && high.at(-1) < 0.45 * shape.top);
});
