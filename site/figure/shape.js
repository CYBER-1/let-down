// What an inflatable is made of: balls, bones (round cones), rings and blocks that are sewn together.
// Sizes are in metres. x is the viewer's right, y is up, z comes towards the viewer. Nothing thinner than ten
// centimetres: a blower can't fill it. Things that are only printed on the nylon are `paint`.

export const COLOURS = {
  red: '#e0202c', darkred: '#96131f', orange: '#ff7a1a', yellow: '#ffc91f', gold: '#e9a81c', green: '#12a150', darkgreen: '#0c6137', mint: '#59d9b0', teal: '#0b9c9c', sky: '#4fb8ff', blue: '#1f5fe0',
  navy: '#1c2a70', purple: '#7d35d6', pink: '#ff5fa8', hotpink: '#ff2e88', brown: '#8a4b22', darkbrown: '#4b2715', tan: '#d9a56a', cream: '#fff0cf', white: '#fbfbff', silver: '#c3ccd9', grey: '#7c8798', black: '#22242e',
};
export const SKINS = { pale: '#ffd9c0', light: '#f7c19c', olive: '#dba573', tan: '#c48a57', brown: '#94592f', dark: '#5f3820' };
export const HAIRS = { black: '#26211f', brown: '#6a3d1e', blond: '#efc04a', red: '#c4491d', grey: '#aeb4bf', white: '#f4f4f8' };

const PATTERNS = { plain: 0, stripes: 1, dots: 2, plaid: 3, zigzag: 4, hearts: 5, snowflakes: 6, candy: 7 };

export class Shape {
  constructor() { this.parts = []; this.paints = []; this.face = null; this.lamps = []; this.ropes = []; }

  put(part, { paint = false, pattern = 'plain', second = 'white', k = 0.03, face = false } = {}) {
    Object.assign(part, { colour: COLOURS[part.colour] ?? part.colour, second: COLOURS[second] ?? second, pattern: PATTERNS[pattern] ?? 0, k, face });
    (paint ? this.paints : this.parts).push(part);
    return this;
  }

  ball(c, r, colour, more) { return this.put({ type: 0, a: c, b: typeof r === 'number' ? [r, r, r] : r, ra: 0, rb: 0, turn: more?.turn, colour }, more); }
  bone(a, b, ra, rb, colour, more) { return this.put({ type: 1, a, b, ra, rb, colour }, more); }
  ring(c, axis, R, r, colour, more) { const l = Math.hypot(...axis); return this.put({ type: 2, a: c, b: axis.map((x) => x / l), ra: R, rb: r, colour }, more); }
  block(c, half, round, colour, more) { return this.put({ type: 3, a: c, b: half, ra: round, rb: 0, turn: more?.turn, colour }, more); }
}

// ---------------------------------------------------------------- distance to the nearest part

export function rotation([yaw = 0, pitch = 0, roll = 0] = []) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  return [cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr, -cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr, sy * cp, -sp, cy * cp];
}

export function distance(o, x, y, z) {
  x -= o.a[0]; y -= o.a[1]; z -= o.a[2];
  if (o.turn) { const m = o.m ??= rotation(o.turn), X = m[0] * x + m[1] * y + m[2] * z, Y = m[3] * x + m[4] * y + m[5] * z; z = m[6] * x + m[7] * y + m[8] * z; x = X; y = Y; }
  if (o.type === 0) {
    const [a, b, c] = o.b, k = Math.hypot(x / a, y / b, z / c);
    return k < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  }
  if (o.type === 1) {
    const bx = o.b[0] - o.a[0], by = o.b[1] - o.a[1], bz = o.b[2] - o.a[2], t = Math.min(1, Math.max(0, (x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz)));
    return Math.hypot(x - t * bx, y - t * by, z - t * bz) - (o.ra + (o.rb - o.ra) * t);
  }
  if (o.type === 2) {
    const h = x * o.b[0] + y * o.b[1] + z * o.b[2], flat = Math.hypot(x - h * o.b[0], y - h * o.b[1], z - h * o.b[2]) - o.ra;
    return Math.hypot(flat, h) - o.rb;
  }
  const r = o.ra, dx = Math.abs(x) - o.b[0] + r, dy = Math.abs(y) - o.b[1] + r, dz = Math.abs(z) - o.b[2] + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - r;
}

// The whole figure: parts flow into each other a little, as nylon does at a seam.
export function field(shape) {
  const { parts } = shape;
  return (x, y, z) => {
    let d = 1e9;
    for (const o of parts) {
      const e = distance(o, x, y, z), k = o.k;
      if (e >= d + k) continue;
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
}
