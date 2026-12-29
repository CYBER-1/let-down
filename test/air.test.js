import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figure } from '../site/figure/people.js';
import { skin } from '../site/figure/mesh.js';
import { load, Soft } from '../site/figure/soft.js';
import { PROPS, sewable } from '../site/words.js';
import { PROPS as SEWN } from '../site/figure/props.js';

await load(readFileSync(new URL('../site/soft.wasm', import.meta.url)));
const shape = figure({ body: 'person', hat: 'santa', moustache: true, glasses: true, prop: 'printer' }), cloth = skin(shape);

// Four seconds with this much air: how high does it stand, and does it hold still?
function after(air) {
  const one = new Soft(cloth, { tall: shape.top });
  for (let i = 0; i < 240; i++) one.step(1 / 60, air, [0.3, 0.1]);
  let high = 0, fast = 0;
  for (let i = 1; i < one.places.length; i += 3) high = Math.max(high, one.places[i]);
  for (const v of one.speeds) fast += v * v;
  return { high, fast: Math.sqrt(fast / one.nv) };
}

test('an inflatable stands with air in it, bows with half of it, and lies down without', () => {
  const full = after(1), half = after(0.45), none = after(0);
  assert.ok(full.high > 0.93 * shape.top, `full: ${full.high}`);
  assert.ok(half.high < 0.9 * full.high && half.high > none.high, `half: ${half.high}`);
  assert.ok(none.high < 0.35 * shape.top, `none: ${none.high}`);
  for (const r of [full, half, none]) assert.ok(r.fast < 1.2, `it settles: ${r.fast}`);
});

test('every thing the word list knows can be sewn', () => {
  assert.deepEqual(Object.keys(PROPS).sort(), Object.keys(SEWN).sort());
  for (const prop of Object.keys(PROPS)) assert.ok(figure(sewable({ prop })).parts.length > 5, prop);
});
