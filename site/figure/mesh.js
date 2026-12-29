// Turns a shape into a closed skin of triangles (surface nets): one point in every cell the surface passes through.

import { field } from './shape.js';

export function skin(shape, cell = 0.046) {
  const f = field(shape), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const o of shape.parts) {
    const far = o.type === 1 ? Math.max(o.ra, o.rb) : o.type === 2 ? o.ra + o.rb : Math.hypot(...(o.type === 3 && o.turn ? o.b : [Math.max(...o.b)]));
    for (const end of o.type === 1 ? [o.a, o.b] : [o.a]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], end[i] - far); hi[i] = Math.max(hi[i], end[i] + far); }
  }
  const from = lo.map((v) => v - cell * 1.7), size = hi.map((v, i) => Math.ceil((v + cell * 1.7 - from[i]) / cell) + 1), [nx, ny, nz] = size;
  const at = (i, j, k) => i + nx * (j + ny * k), d = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) d[at(i, j, k)] = f(from[0] + i * cell, from[1] + j * cell, from[2] + k * cell);

  const slope = (x, y, z, e = 0.004) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map((v) => v / l); };
  const point = new Int32Array(nx * ny * nz).fill(-1), places = [], normals = [], corner = new Float32Array(8);
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) { corner[c] = d[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (corner[c] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of EDGES) {
      if (corner[a] < 0 === corner[b] < 0) continue;
      const t = corner[a] / (corner[a] - corner[b]);
      x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++;
    }
    let p = [from[0] + (i + x / n) * cell, from[1] + (j + y / n) * cell, from[2] + (k + z / n) * cell], g;
    for (let r = 0; r < 2; r++) { g = slope(...p); const off = Math.max(-0.4 * cell, Math.min(0.4 * cell, f(...p))); p = p.map((v, m) => v - g[m] * off); }
    point[at(i, j, k)] = places.length / 3;
    places.push(...p); normals.push(...slope(...p));
  }

  const triangles = [], p3 = (v) => places.slice(3 * v, 3 * v + 3), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const quad = (a, b, c, e, turned) => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return;
    const [q, r, s, t] = turned ? [a, e, c, b] : [a, b, c, e];
    if (far(p3(q), p3(s)) < far(p3(r), p3(t))) triangles.push(q, r, s, q, s, t); else triangles.push(r, s, t, r, t, q);
  };
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    const here = d[at(i, j, k)] < 0;
    if (j && k && here !== d[at(i + 1, j, k)] < 0) quad(point[at(i, j - 1, k - 1)], point[at(i, j, k - 1)], point[at(i, j, k)], point[at(i, j - 1, k)], !here);
    if (i && k && here !== d[at(i, j + 1, k)] < 0) quad(point[at(i - 1, j, k - 1)], point[at(i - 1, j, k)], point[at(i, j, k)], point[at(i, j, k - 1)], !here);
    if (i && j && here !== d[at(i, j, k + 1)] < 0) quad(point[at(i - 1, j - 1, k)], point[at(i, j - 1, k)], point[at(i, j, k)], point[at(i - 1, j, k)], !here);
  }

  const threads = new Map(), nv = places.length / 3;
  for (let t = 0; t < triangles.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const [i, j] = [triangles[t + a], triangles[t + b]].sort((x, y) => x - y);
    threads.set(i * nv + j, [i, j]);
  }
  // Threads that touch the same point are kept apart in the list, so that a pull runs through the skin quickly.
  const edges = [...threads.values()];
  for (let i = edges.length - 1, seed = 7; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [edges[i], edges[j]] = [edges[j], edges[i]]; }
  return { places: Float32Array.from(places), normals: Float32Array.from(normals), triangles: Uint32Array.from(triangles), edges: Uint32Array.from(edges.flat()) };
}

// Strings between points that are several threads apart, so that the weight of the hat reaches the boots in few steps.
// Each point gets two strings five threads long and one of twelve, in directions that differ from point to point.
export function strings(skin, hops = [12, 5, 5]) {
  const { places: p, edges } = skin, nv = p.length / 3, start = new Uint32Array(nv + 1), next = new Uint32Array(edges.length), fill = new Uint32Array(nv);
  for (const v of edges) start[v + 1]++;
  for (let i = 0; i < nv; i++) start[i + 1] += start[i];
  for (let e = 0; e < edges.length; e += 2) { const a = edges[e], b = edges[e + 1]; next[start[a] + fill[a]++] = b; next[start[b] + fill[b]++] = a; }
  const seen = new Int32Array(nv).fill(-1), queue = new Uint32Array(nv), out = hops.map(() => []);
  const deepest = Math.max(...hops);
  for (let i = 0; i < nv; i++) {
    const long = i % 2 === 0 ? deepest : 5;                         // only every second point needs the long walk
    let from = 0, to = 1, hop = 0; queue[0] = i; seen[i] = i;
    while (hop < long) {
      const end = to;
      for (; from < end; from++) for (let k = start[queue[from]]; k < start[queue[from] + 1]; k++) { const j = next[k]; if (seen[j] !== i) { seen[j] = i; queue[to++] = j; } }
      hop++;
      if (to === end) break;
      hops.forEach((h, n) => { if (h === hop) out[n].push(i, queue[end + ((i * 7919 + n * Math.floor((to - end) / 2)) % (to - end))]); });
    }
  }
  return new Uint32Array(out.flat());
}
