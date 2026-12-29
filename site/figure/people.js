// Who stands on the lawn: seven kinds of bodies, hair, hats and faces. A design is a few words, for example
//   { body: 'person', skin: 'tan', hair: 'short', hairColour: 'grey', hat: 'santa', moustache: true, glasses: true, colour: 'red', pattern: 'stripes', second: 'white', prop: 'printer' }

import { Shape, SKINS, HAIRS, COLOURS } from './shape.js';
import { PROPS } from './props.js';

const P = { paint: true };

// ---------------------------------------------------------------- hats: drawn around the top of a head of radius 1

const HATS = {
  none: () => {},
  santa: (s, h) => { s.ring(h(0, 0.5, 0), [0, 1, 0.05], h.r * 0.78, h.r * 0.24, 'white'); s.bone(h(0, 0.7, -0.05), h(0.5, 1.5, -0.05), h.r * 0.8, h.r * 0.34, 'red'); s.bone(h(0.5, 1.5, -0.05), h(1.05, 1.28, 0.1), h.r * 0.33, h.r * 0.2, 'red'); s.ball(h(1.2, 1.08, 0.16), h.r * 0.3, 'white'); },
  elf: (s, h) => { s.ring(h(0, 0.52, 0), [0, 1, 0.05], h.r * 0.76, h.r * 0.22, 'red'); s.bone(h(0, 0.7, 0), h(-0.12, 1.95, -0.1), h.r * 0.8, h.r * 0.2, 'green', { pattern: 'stripes', second: 'yellow' }); s.ball(h(-0.13, 2.18, -0.1), h.r * 0.2, 'gold'); },
  beanie: (s, h, d) => { s.ball(h(0, 0.62, -0.05), [h.r * 1.03, h.r * 0.72, h.r * 1.02], d.second ?? 'blue', { pattern: 'zigzag', second: d.colour ?? 'yellow' }); s.ring(h(0, 0.42, 0.02), [0, 1, 0.08], h.r * 0.84, h.r * 0.2, d.colour ?? 'yellow'); s.ball(h(0, 1.45, -0.05), h.r * 0.3, 'white'); },
  tophat: (s, h) => { s.ring(h(0, 0.68, 0), [0, 1, 0], h.r * 0.86, h.r * 0.17, 'black'); s.bone(h(0, 0.85, 0), h(0, 1.65, 0), h.r * 0.66, h.r * 0.74, 'black'); s.ring(h(0, 0.98, 0), [0, 1, 0], h.r * 0.6, h.r * 0.17, 'red'); },
  cowboy: (s, h) => { s.ball(h(0, 0.72, 0), [h.r * 1.65, h.r * 0.2, h.r * 1.05], 'brown'); s.ball(h(-0.24, 1.12, 0), [h.r * 0.52, h.r * 0.55, h.r * 0.6], 'brown'); s.ball(h(0.24, 1.12, 0), [h.r * 0.52, h.r * 0.55, h.r * 0.6], 'brown'); s.ring(h(0, 0.86, 0), [0, 1, 0], h.r * 0.6, h.r * 0.15, 'gold'); },
  chef: (s, h) => { s.bone(h(0, 0.66, 0), h(0, 1.0, 0), h.r * 0.76, h.r * 0.72, 'white'); for (const a of [0, 1.26, 2.51, 3.77, 5.03]) s.ball(h(0.52 * Math.cos(a), 1.5, 0.52 * Math.sin(a)), h.r * 0.54, 'white'); },
  crown: (s, h) => { s.ring(h(0, 0.72, 0), [0, 1, 0], h.r * 0.68, h.r * 0.2, 'yellow'); for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * 1.2566; s.bone(h(0.7 * Math.cos(a), 0.78, 0.7 * Math.sin(a)), h(0.78 * Math.cos(a), 1.32, 0.78 * Math.sin(a)), h.r * 0.19, h.r * 0.15, 'yellow'); s.ball(h(0.7 * Math.cos(a), 0.72, 0.7 * Math.sin(a) + 0.12), h.r * 0.1, ['red', 'blue', 'green', 'red', 'blue'][i], P); } },
  antlers: (s, h) => { for (const x of [-1, 1]) { s.bone(h(0.35 * x, 0.8, 0), h(0.85 * x, 1.75, 0), h.r * 0.17, h.r * 0.15, 'tan'); s.bone(h(0.62 * x, 1.3, 0), h(1.2 * x, 1.4, 0), h.r * 0.15, h.r * 0.14, 'tan'); } },
  earmuffs: (s, h) => { s.ring(h(0, 0.06, 0), [0, 0, 1], h.r * 1.08, h.r * 0.13, 'silver'); s.ball(h(1.12, 0, 0), [h.r * 0.24, h.r * 0.42, h.r * 0.42], 'hotpink'); s.ball(h(-1.12, 0, 0), [h.r * 0.24, h.r * 0.42, h.r * 0.42], 'hotpink'); },
  cap: (s, h, d) => { s.ball(h(0, 0.55, -0.04), [h.r * 1.03, h.r * 0.66, h.r * 1.04], d.second ?? 'navy'); s.ball(h(0, 0.46, 1.02), [h.r * 0.68, h.r * 0.15, h.r * 0.6], d.second ?? 'navy'); s.ball(h(0, 0.78, 0.86), [h.r * 0.24, h.r * 0.24, h.r * 0.2], 'white', P); },
  party: (s, h) => { s.bone(h(0, 0.75, 0), h(0, 2.0, 0), h.r * 0.62, h.r * 0.16, 'hotpink', { pattern: 'dots', second: 'yellow' }); s.ball(h(0, 2.2, 0), h.r * 0.24, 'yellow'); },
  hardhat: (s, h) => { s.ball(h(0, 0.55, 0), [h.r * 1.08, h.r * 0.78, h.r * 1.1], 'yellow'); s.ball(h(0, 0.42, 0.25), [h.r * 1.2, h.r * 0.16, h.r * 1.25], 'yellow'); s.bone(h(0, 1.28, -0.5), h(0, 1.28, 0.5), h.r * 0.17, h.r * 0.17, 'yellow'); },
  nurse: (s, h) => { s.block(h(0, 0.98, 0.1), [h.r * 0.62, h.r * 0.36, h.r * 0.34], h.r * 0.2, 'white'); s.block(h(0, 1.0, 0.45), [h.r * 0.22, h.r * 0.07, h.r * 0.2], 0, 'red', P); s.block(h(0, 1.0, 0.45), [h.r * 0.07, h.r * 0.22, h.r * 0.2], 0, 'red', P); },
  graduate: (s, h) => { s.ball(h(0, 0.62, 0), [h.r * 0.92, h.r * 0.5, h.r * 0.92], 'navy'); s.block(h(0, 1.12, 0), [h.r * 0.98, h.r * 0.15, h.r * 0.98], h.r * 0.12, 'navy', { turn: [0.4, 0, 0] }); s.bone(h(0.9, 1.1, 0.75), h(0.95, 0.45, 0.8), h.r * 0.13, h.r * 0.17, 'yellow'); },
};

const HAIR = {
  bald: () => {},
  short: (s, h, c) => { s.ball(h(0, 0.34, -0.16), [h.r * 1.05, h.r * 0.84, h.r * 1.0], c); },
  curly: (s, h, c) => { for (const [x, y, z] of [[-0.75, 0.42, 0.1], [0.75, 0.42, 0.1], [-0.42, 0.85, 0.15], [0.42, 0.85, 0.15], [0, 1.0, 0.0], [-0.95, 0.0, -0.15], [0.95, 0.0, -0.15], [0, 0.5, -0.7]]) s.ball(h(x, y, z), h.r * 0.44, c); },
  long: (s, h, c) => { s.ball(h(0, 0.36, -0.16), [h.r * 1.07, h.r * 0.84, h.r * 1.0], c); for (const x of [-1, 1]) s.bone(h(0.86 * x, 0.15, -0.12), h(0.98 * x, -1.15, 0.0), h.r * 0.33, h.r * 0.27, c); s.bone(h(0, 0, -0.6), h(0, -1.1, -0.5), h.r * 0.6, h.r * 0.5, c); },
  bob: (s, h, c) => { s.ball(h(0, 0.36, -0.14), [h.r * 1.1, h.r * 0.84, h.r * 1.02], c); for (const x of [-1, 1]) s.ball(h(0.94 * x, -0.18, -0.05), [h.r * 0.32, h.r * 0.6, h.r * 0.55], c); },
  bun: (s, h, c) => { s.ball(h(0, 0.34, -0.16), [h.r * 1.04, h.r * 0.84, h.r * 1.0], c); s.ball(h(0, 1.3, -0.15), h.r * 0.42, c); },
  pigtails: (s, h, c) => { s.ball(h(0, 0.34, -0.16), [h.r * 1.04, h.r * 0.84, h.r * 1.0], c); for (const x of [-1, 1]) { s.ball(h(1.22 * x, 0.35, -0.1), h.r * 0.3, c); s.bone(h(1.3 * x, 0.2, -0.1), h(1.5 * x, -0.65, 0), h.r * 0.27, h.r * 0.17, c); } },
};

// ---------------------------------------------------------------- bodies

function arms(s, colour, hand, shoulder, more = {}) {
  for (const x of [-1, 1]) {
    s.bone([x * shoulder[0], shoulder[1], shoulder[2]], [x * (shoulder[0] + 0.2), shoulder[1] - 0.36, 0.2], 0.155, 0.13, colour, more);
    s.bone([x * (shoulder[0] + 0.2), shoulder[1] - 0.36, 0.2], [x * 0.34, shoulder[1] - 0.45, 0.5], 0.13, 0.11, colour, more);
    s.ball([x * 0.3, shoulder[1] - 0.45, 0.56], 0.125, hand);
  }
}

const BODIES = {
  person(s, d) {
    const skin = SKINS[d.skin] ?? SKINS.light, cut = { pattern: d.pattern, second: d.second };
    s.ball([-0.23, 0.12, 0.07], [0.2, 0.15, 0.27], d.shoes ?? 'black').ball([0.23, 0.12, 0.07], [0.2, 0.15, 0.27], d.shoes ?? 'black');
    if (d.skirt) s.bone([0, 0.36, 0], [0, 0.82, 0], 0.44, 0.36, d.trousers ?? 'navy');
    else for (const x of [-1, 1]) s.bone([0.22 * x, 0.24, 0], [0.18 * x, 0.72, 0], 0.18, 0.24, d.trousers ?? 'navy');
    s.ball([0, 1.0, 0], [d.stout ? 0.6 : 0.5, 0.5, d.stout ? 0.5 : 0.41], d.colour, cut).ball([0, 1.33, 0], [0.42, 0.29, 0.33], d.colour, cut);
    arms(s, d.colour, d.gloves ?? 'white', [0.4, 1.42, 0.02], cut);
    s.ring([0, 1.6, 0.03], [0, 1, 0.12], 0.2, 0.1, d.scarf ?? d.second ?? 'white', { pattern: 'stripes', second: d.colour });
    s.ball([0, 1.93, 0.03], [0.35, 0.36, 0.34], skin, { k: 0.02, face: true });
    s.ball([-0.36, 1.92, 0], [0.075, 0.1, 0.08], skin).ball([0.36, 1.92, 0], [0.075, 0.1, 0.08], skin).ball([0, 1.88, 0.38], d.nose === 'big' ? 0.105 : 0.075, d.nose === 'red' ? 'red' : skin);
    return { head: [0, 1.93, 0.03], r: 0.35, hold: [0, 1.0, 0.72] };
  },
  snowman(s, d) {
    s.ball([0, 0.5, 0], [0.66, 0.54, 0.6], 'white').ball([0, 1.2, 0], [0.5, 0.42, 0.46], 'white');
    for (const [y, z] of [[1.38, 0.42], [1.2, 0.47], [1.02, 0.45], [0.72, 0.56]]) s.ball([0, y, z], 0.055, 'black', P);
    arms(s, 'brown', d.gloves ?? 'red', [0.42, 1.36, 0.02]);
    s.ring([0, 1.54, 0.02], [0, 1, 0.1], 0.23, 0.11, d.scarf ?? d.colour, { pattern: 'stripes', second: d.second ?? 'white' }).bone([0.2, 1.5, 0.24], [0.3, 1.12, 0.42], 0.1, 0.08, d.scarf ?? d.colour, { pattern: 'stripes', second: d.second ?? 'white' });
    s.ball([0, 1.88, 0.02], [0.36, 0.35, 0.35], 'white', { k: 0.02, face: true }).bone([0, 1.86, 0.36], [0.02, 1.82, 0.66], 0.085, 0.052, 'orange');
    return { head: [0, 1.88, 0.02], r: 0.36, hold: [0, 0.95, 0.78] };
  },
  penguin(s, d) {
    s.ball([-0.22, 0.09, 0.14], [0.2, 0.09, 0.27], 'orange').ball([0.22, 0.09, 0.14], [0.2, 0.09, 0.27], 'orange');
    s.ball([0, 0.92, 0], [0.62, 0.84, 0.54], 'black').ball([0, 0.86, 0.22], [0.47, 0.72, 0.4], 'white', P);
    arms(s, 'black', 'black', [0.44, 1.36, 0.0]);
    s.ring([0, 1.58, 0.03], [0, 1, 0.1], 0.26, 0.1, d.scarf ?? d.colour, { pattern: 'stripes', second: d.second ?? 'white' });
    s.ball([0, 1.9, 0.02], [0.38, 0.36, 0.36], 'black', { k: 0.02, face: true }).ball([-0.14, 1.88, 0.2], [0.19, 0.24, 0.24], 'white', P).ball([0.14, 1.88, 0.2], [0.19, 0.24, 0.24], 'white', P).bone([0, 1.82, 0.34], [0, 1.77, 0.56], 0.1, 0.055, 'orange');
    return { head: [0, 1.9, 0.02], r: 0.37, hold: [0, 0.95, 0.8] };
  },
  bear(s, d) {
    const fur = d.fur ?? 'brown';
    s.ball([-0.27, 0.15, 0.1], [0.21, 0.17, 0.27], fur).ball([0.27, 0.15, 0.1], [0.21, 0.17, 0.27], fur);
    s.ball([0, 0.88, 0], [0.62, 0.7, 0.55], fur).ball([0, 0.84, 0.3], [0.42, 0.52, 0.34], 'tan', P);
    arms(s, fur, fur, [0.46, 1.32, 0.0]);
    s.ring([0, 1.52, 0.03], [0, 1, 0.1], 0.26, 0.095, d.scarf ?? d.colour, { pattern: 'stripes', second: d.second ?? 'white' });
    s.ball([0, 1.88, 0.02], [0.42, 0.37, 0.37], fur, { k: 0.02, face: true }).ball([0, 1.79, 0.32], [0.18, 0.14, 0.15], 'tan').ball([0, 1.86, 0.45], [0.075, 0.055, 0.05], 'black', P);
    s.ball([-0.33, 2.18, -0.02], [0.14, 0.14, 0.09], fur).ball([0.33, 2.18, -0.02], [0.14, 0.14, 0.09], fur).ball([-0.33, 2.18, 0.07], [0.08, 0.08, 0.06], 'tan', P).ball([0.33, 2.18, 0.07], [0.08, 0.08, 0.06], 'tan', P);
    return { head: [0, 1.88, 0.02], r: 0.38, hold: [0, 0.95, 0.82], small: 0.78 };
  },
  gingerbread(s, d) {
    for (const x of [-1, 1]) { s.bone([0.16 * x, 0.76, 0], [0.31 * x, 0.2, 0], 0.22, 0.2, '#b8692e'); s.ring([0.29 * x, 0.27, 0], [-0.27 * x, 1, 0], 0.2, 0.035, 'white', P); s.ring([0.29 * x, 0.38, 0], [-0.27 * x, 1, 0], 0.21, 0.03, 'white', P); }
    s.ball([0, 1.08, 0], [0.43, 0.46, 0.3], '#b8692e');
    for (const [y, c] of [[1.34, 'red'], [1.1, 'green']]) s.ball([0, y, 0.27], 0.07, c, P);
    arms(s, '#b8692e', '#b8692e', [0.38, 1.36, 0.0]);
    s.ball([0, 1.82, 0.02], [0.4, 0.38, 0.29], '#b8692e', { k: 0.05, face: true }).ball([-0.12, 1.5, 0.27], [0.13, 0.08, 0.075], d.colour, { turn: [0, 0, 0.35] }).ball([0.12, 1.5, 0.27], [0.13, 0.08, 0.075], d.colour, { turn: [0, 0, -0.35] });
    return { head: [0, 1.82, -0.03], r: 0.36, hold: [0, 0.94, 0.68] };
  },
  reindeer(s, d) {
    const fur = 'brown';
    s.ball([-0.24, 0.12, 0.07], [0.18, 0.15, 0.24], 'darkbrown').ball([0.24, 0.12, 0.07], [0.18, 0.15, 0.24], 'darkbrown');
    for (const x of [-1, 1]) s.bone([0.23 * x, 0.24, 0], [0.18 * x, 0.72, 0], 0.17, 0.23, fur);
    s.ball([0, 1.0, 0], [0.5, 0.52, 0.42], d.colour, { pattern: d.pattern, second: d.second }).ball([0, 1.33, 0], [0.4, 0.28, 0.32], d.colour, { pattern: d.pattern, second: d.second });
    arms(s, d.colour, 'darkbrown', [0.4, 1.42, 0.02], { pattern: d.pattern, second: d.second });
    s.ring([0, 1.58, 0.03], [0, 1, 0.1], 0.21, 0.09, 'gold');
    s.ball([0, 1.93, 0], [0.32, 0.36, 0.32], fur, { k: 0.02, face: true }).ball([0, 1.79, 0.26], [0.2, 0.17, 0.24], 'tan').ball([0, 1.86, 0.5], 0.1, 'red');
    s.ball([-0.4, 2.02, -0.03], [0.17, 0.08, 0.06], fur, { turn: [0, 0, 0.3] }).ball([0.4, 2.02, -0.03], [0.17, 0.08, 0.06], fur, { turn: [0, 0, -0.3] });
    return { head: [0, 1.94, 0], r: 0.33, hold: [0, 1.0, 0.76], antlers: true };
  },
};

export const BODY = Object.keys(BODIES), HAT = Object.keys(HATS), HAIRSTYLE = Object.keys(HAIR), PATTERN = ['plain', 'stripes', 'dots', 'plaid', 'zigzag', 'hearts', 'snowflakes', 'candy'];

export function figure(design) {
  const d = { body: 'person', colour: 'red', second: 'white', pattern: 'plain', hat: 'none', hair: 'short', ...design };
  if (!COLOURS[d.colour]) d.colour = 'red';
  const s = new Shape(), { head, r, hold, small = 1, antlers } = (BODIES[d.body] ?? BODIES.person)(s, d);
  const h = (x, y, z) => [head[0] + x * r, head[1] + y * r, head[2] + z * r];
  h.r = r;
  // Hair and hats sit a little higher, so that the brows show
  const raised = (x, y, z) => h(x, y + 0.12, z); raised.r = r;
  const hairy = d.body === 'person', hairs = HAIRS[d.hairColour] ?? HAIRS.brown;
  if (hairy) (HAIR[d.hair] ?? HAIR.short)(s, raised, hairs, d);
  if (d.moustache) for (const x of [-1, 1]) s.bone(h(0.1 * x, -0.42, 0.98), h(0.62 * x, -0.56, 0.78), 0.075, 0.048, hairy ? hairs : HAIRS.white);
  if (d.beard) s.ball(h(0, -0.72, 0.5), [r * 0.72, r * 0.6, r * 0.55], hairy ? hairs : HAIRS.white);
  if (antlers) HATS.antlers(s, h, d);
  if (!antlers || d.hat !== 'antlers') (HATS[d.hat] ?? HATS.none)(s, raised, d);
  (PROPS[d.prop] ?? PROPS.parcel)(s, (x, y, z) => [hold[0] + x, hold[1] + y, hold[2] + z]);
  s.head = { at: head, r, kind: d.body, glasses: !!d.glasses, brows: d.brows ?? 'plain', mood: d.mood ?? 'hopeful', lips: !!d.lips, hair: hairs, small };
  s.lamps = [[0, 0.5, 0.05], [0, 1.15, 0.05], [head[0], head[1], 0]];
  s.top = Math.max(...s.parts.map((o) => (o.type === 1 ? Math.max(o.a[1] + o.ra, o.b[1] + o.rb) : o.a[1] + (o.type === 2 ? o.ra * Math.hypot(o.b[0], o.b[2]) + o.rb : Math.max(...o.b)))));
  return s;
}
