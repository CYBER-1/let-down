// One inflatable as you see it at night: nylon panels with seams and puckers, printed patterns and faces, lamps inside.
// Panels, seams and prints are not a texture. The shader knows the balls, bones, rings and blocks the figure was sewn
// from and works out for every dot which panel it lies on, so edges stay sharp at any size.

import { program, texture, buffer as make, linear, NOISE, TAME } from './gl.js';
import { distance, rotation } from '../figure/shape.js';
import { face } from './face.js';

const VERTEX = `
layout(location=0) in vec3 cut; layout(location=1) in vec3 place; layout(location=2) in vec3 normal; layout(location=3) in float slack;
layout(location=4) in uvec4 near; layout(location=5) in uvec4 paint;
uniform mat4 view; uniform vec4 stand;                             // stand: x, z on the lawn, and its turn as sine and cosine
out vec3 C, W; centroid out vec3 N; out float S; flat out uvec4 A, B;
vec3 turned(vec3 p) { return vec3(p.x * stand.w + p.z * stand.z, p.y, p.z * stand.w - p.x * stand.z); }
void main() { C = cut; W = turned(place) + vec3(stand.x, 0., stand.y); N = turned(normal); S = slack; A = near; B = paint; gl_Position = view * vec4(W, 1.); }`;

const FRAGMENT = `
in vec3 C, W; centroid in vec3 N; in float S; flat in uvec4 A, B;
uniform sampler2D parts, print; uniform vec3 eye; uniform vec4 head; uniform vec4 lamp[3]; uniform vec3 ropes[4]; uniform float dust, mark, time;
layout(location=0) out vec4 dot0;
${NOISE}${TAME}
const float TAU = 6.2831853;
struct Part { vec3 a, b, colour, second; float ra, rb; int type, pattern; mat3 turn; float face; };
Part part(uint n) {
  int y = int(n); vec4 t0 = texelFetch(parts, ivec2(0, y), 0), t1 = texelFetch(parts, ivec2(1, y), 0), t2 = texelFetch(parts, ivec2(2, y), 0), t3 = texelFetch(parts, ivec2(3, y), 0);
  Part o; o.a = t0.xyz; o.type = int(t0.w); o.b = t1.xyz; o.ra = t1.w; o.colour = t2.rgb; o.rb = t2.w; o.second = t3.rgb; o.pattern = int(t3.w);
  vec4 r0 = texelFetch(parts, ivec2(4, y), 0), r1 = texelFetch(parts, ivec2(5, y), 0), r2 = texelFetch(parts, ivec2(6, y), 0);
  o.turn = transpose(mat3(r0.xyz, r1.xyz, r2.xyz)); o.face = r0.w;
  return o;
}
float away(Part o, vec3 r) {
  vec3 p = o.turn * (r - o.a);
  if (o.type == 0) { vec3 u = p / o.b; float k = length(u); return k * (k - 1.) / max(length(u / o.b), 1e-5); }
  if (o.type == 1) { vec3 b = o.b - o.a; float t = clamp(dot(r - o.a, b) / dot(b, b), 0., 1.); return length(r - o.a - t * b) - mix(o.ra, o.rb, t); }
  if (o.type == 2) { p = r - o.a; float h = dot(p, o.b); return length(vec2(length(p - h * o.b) - o.ra, h)) - o.rb; }
  vec3 q = abs(p) - o.b + o.ra; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - o.ra;
}
// Where on its panel a point lies, in metres (xy), and how far it is to the next seam of that panel (z)
vec3 panel(Part o, vec3 r) {
  if (o.type == 0) {
    vec3 p = o.turn * (r - o.a); if (o.b.y < .5 * min(o.b.x, o.b.z)) return vec3(p.xz, 9.);
    float big = max(o.b.x, max(o.b.y, o.b.z)), f = atan(p.x, p.z + 1e-6), rho = length(p.xz);
    float n = max(4., 2. * floor(TAU * max(o.b.x, o.b.z) / .5 + .5)), s = big < .17 ? 9. : abs(fract(f / TAU * n + .5) - .5) * TAU * rho / n;
    if (big >= .17 && rho < .05) s = min(s, .05 + rho);
    return vec3(f * max(o.b.x, o.b.z), p.y, s);
  }
  if (o.type == 1) {
    vec3 b = o.b - o.a, d = normalize(b), e = normalize(cross(d, abs(d.y) < .8 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), g = cross(d, e), q = r - o.a;
    float h = dot(q, d), f = atan(dot(q, e), dot(q, g)), rad = max(o.ra, o.rb), rho = length(q - h * d), n = rad > .16 ? 4. : 2.;
    return vec3(f * rad, h, rad < .07 ? 9. : abs(fract(f / TAU * n + .25) - .5) * TAU * rho / n);
  }
  if (o.type == 2) {
    vec3 d = o.b, e = normalize(cross(d, abs(d.y) < .8 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), g = cross(d, e), q = r - o.a;
    float f = atan(dot(q, e), dot(q, g)), h = dot(q, d), n = max(3., floor(TAU * o.ra / .24 + .5));
    return vec3(atan(h, length(q - h * d) - o.ra) * o.rb, f * o.ra, o.rb < .05 ? 9. : abs(fract(f / TAU * n) - .5) * TAU * o.ra / n);
  }
  vec3 p = o.turn * (r - o.a), u = abs(p) / o.b, left = o.b - abs(p);
  if (u.z >= u.x && u.z >= u.y) return vec3(p.xy, min(left.x, left.y));
  if (u.y >= u.x) return vec3(p.xz, min(left.x, left.z));
  return vec3(p.zy, min(left.z, left.y));
}
float over(float edge, float x) { float w = fwidth(x) * .75 + 1e-5; return smoothstep(edge - w, edge + w, x); }
vec3 printed(Part o, vec3 at) {
  vec2 p = at.xy; float m = 0.;
  if (o.pattern == 1) m = over(.25, abs(fract(p.y / .19) - .5));
  else if (o.pattern == 2) { vec2 g = p / .16; g.x += .5 * mod(floor(g.y), 2.); m = 1. - over(.27, length(fract(g) - .5)); }
  else if (o.pattern == 3) { m = .5 * over(.32, abs(fract(p.x / .2) - .5)) + .5 * over(.32, abs(fract(p.y / .2) - .5)); }
  else if (o.pattern == 4) m = over(.25, abs(fract((p.y + .055 * abs(fract(p.x / .13) - .5) * 4.) / .19) - .5));
  else if (o.pattern == 5) { vec2 g = p / .19; g.x += .5 * mod(floor(g.y), 2.); g = (fract(g) - .5) * 3.4; g.y += .1; float a = g.y - .62 * sqrt(abs(g.x)); m = 1. - over(.75, g.x * g.x + a * a * 1.25); }
  else if (o.pattern == 6) { vec2 g = p / .22; g.x += .5 * mod(floor(g.y), 2.); g = fract(g) - .5; float f = atan(g.y, g.x), k = abs(fract(f / TAU * 6. + .5) - .5) * TAU / 6., l = length(g); float arm = abs(sin(k)) * l, twig = abs(l - .22 - arm * .8); m = (1. - over(.028, arm)) * step(l, .36); m = max(m, (1. - over(.026, twig)) * step(arm, .09)); }
  else if (o.pattern == 7) m = over(.25, abs(fract((p.x + p.y) / .17) - .5));
  return mix(o.colour, o.second, m);
}
// What the shiny side of the nylon reflects: night, snow, the house with too many lights behind, a street lamp in front
vec3 around(vec3 r, float sharp) {
  vec3 c = mix(vec3(.10, .10, .17), vec3(.012, .02, .06), smoothstep(-.05, .5, r.y));
  float back = smoothstep(.1, -.7, r.z), band = exp(-pow((r.y - mix(.08, .22, sharp)) / mix(.55, .2, sharp), 2.));
  c += back * band * vec3(1.5, .95, .5) * (.8 + sharp * (.4 * noise2(vec2(atan(r.x, -r.z) * 26., r.y * 34.)) - .2));
  c += vec3(1.25, 1.05, .8) * pow(max(dot(r, normalize(vec3(-.5, .62, .6))), 0.), 90.) * 3.;
  c += vec3(.5, .6, .9) * pow(max(dot(r, normalize(vec3(.75, .5, .42))), 0.), 40.) * .5;
  return c;
}
void main() {
  // The panel: the nearest part, and how near the next one is
  float d1 = 9., d2 = 9.; uint n1 = 255u;
  for (int i = 0; i < 4; i++) { if (A[i] == 255u) break; float d = away(part(A[i]), C); if (d < d1) { d2 = d1; d1 = d; n1 = A[i]; } else if (d < d2) d2 = d; }
  Part o = part(n1);
  vec3 at = panel(o, C);
  float seam = min((d2 - d1) * .7, 9.), gore = at.z, close = min(seam, gore);
  vec3 cloth = printed(o, at);
  for (int i = 0; i < 4; i++) { if (B[i] == 255u) break; Part q = part(B[i]); float d = away(q, C), w = fwidth(d) * .75 + 1e-5; vec3 c = printed(q, panel(q, C)); cloth = mix(c, cloth, smoothstep(-w, w, d)); }
  if (o.face > .5 && C.z > head.z) { vec2 u = (C.xy - head.xy) / (head.w * 2.5) + .5; if (u == clamp(u, 0., 1.)) { vec4 t = texture(print, vec2(u.x, 1. - u.y)); cloth = mix(cloth, t.rgb / max(t.a, .002), t.a); } }

  // How the cloth lies: it bulges between the seams, puckers along them, and folds where there is more of it than air
  float size = length(fwidth(C)), fine = 1. - smoothstep(.004, .02, size), loose = clamp(S * 3.2, 0., 1.);
  float along = gore < seam ? at.y : at.x + at.y;
  float pucker = (noise2(vec2(along * 62., close * 9.)) - .5) * exp(-close / (.035 + .05 * loose)) * (.0055 + .006 * loose);
  float bulge = -.010 * exp(-gore / .028) - .016 * exp(-seam / .024);
  vec3 q = C * 7. + 3.1 * vec3(noise(C * 3.1), noise(C * 3.1 + 17.), noise(C * 3.1 + 41.));
  float fold = (1. - abs(2. * noise(q) - 1.)) * .055 * loose + (1. - abs(2. * noise(q * 2.7 + 9.) - 1.)) * .016 * loose;
  // What is smaller than a dot is left out. Along the outline that is nearly everything
  float high = pucker * fine + bulge * (1. - smoothstep(.010, .036, size)) + fold * (1. - smoothstep(.026, .09, size)) + (noise(C * 26.) - .5) * .0022 * fine;
  vec3 n = normalize(N), dx = dFdx(W), dy = dFdy(W), v = normalize(eye - W);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
  if (abs(det) > 1e-12) n = normalize(abs(det) * n - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2));
  if (dot(n, v) < 0.) n = normalize(n - 1.02 * dot(n, v) * v);

  float stitch = exp(-pow(gore / .0065, 2.)) * .55 + exp(-pow(seam / .008, 2.)) * .7;
  float corner = mix(.42, 1., smoothstep(0., .07, seam)) * mix(.35, 1., smoothstep(-.05, .45, W.y));

  // The lamps inside, seen through the cloth
  vec3 through = pow(cloth, vec3(1.12)) * vec3(1., .94, .84), light = vec3(0.);
  for (int i = 0; i < 3; i++) {
    vec3 l = W - lamp[i].xyz; float dd = dot(l, l), face1 = .32 + .68 * max(dot(n, l) / sqrt(dd + 1e-6), 0.);
    light += through * lamp[i].w * face1 * .105 / (dd + .06);
    vec3 c = lamp[i].xyz - eye; float t = dot(c, -v); vec3 m = eye - v * t - lamp[i].xyz; if (t > distance(eye, W) - .05) light += through * lamp[i].w * 1.15 * exp(-dot(m, m) / .006);
  }
  light *= 1. - .62 * clamp(stitch, 0., 1.);

  // The night outside: sky, snow, the lit house behind, the street lamp in front
  float up = n.y * .5 + .5;
  vec3 sky = mix(vec3(.050, .048, .082), vec3(.018, .028, .075), up) * corner;
  vec3 lit = cloth * (sky + vec3(.62, .40, .20) * pow(max(dot(n, normalize(vec3(.1, .35, -.92))) * .6 + .4, 0.), 2.) * .50 * corner + vec3(.50, .41, .31) * max(dot(n, normalize(vec3(-.5, .62, .6))) * .75 + .25, 0.) * .42 * corner);
  float edge = pow(1. - max(dot(n, v), 0.), 4.);
  // Where the cloth turns faster than the dots can show it, its shine is spread out instead of sparkling. The light along
  // the outline comes from behind, without any detail, or it would break into dots
  vec3 nx = dFdx(n), ny = dFdy(n), r = reflect(-v, n); float rough = dot(nx, nx) + dot(ny, ny);
  vec3 shine = (min(around(r, 1. / (1. + 30. * rough)) * .06, 1.2) / (1. + 9. * rough) + min(around(r, 0.), 1.2) * .36 * edge) * mix(1., .6, loose);
  vec3 c = lit * (1. - .45 * clamp(stitch, 0., 1.)) + light + shine;

  // Snow that settled on whoever has been down for days
  float cover = smoothstep(.62 - .5 * dust, .95 - .35 * dust, n.y + (noise(C * 19.) - .5) * .5) * smoothstep(0., .12, dust);
  c = mix(c, vec3(.30, .34, .48) * (.55 + .45 * up) + light * .22, cover * .93);
  c += mark * vec3(1., .85, .55) * edge * 1.6;
  dot0 = vec4(tame(min(c, 5.)), 1.);
}`;

export class Nylon {
  constructor(gl) { this.gl = gl; this.shader = program(gl, VERTEX, FRAGMENT, 'nylon'); }

  // shape: from figure(). skin: from skin(). Gives back what draw() needs.
  figure(shape, skin) {
    const { gl } = this, own = [], buffer = (...a) => own[own.push(make(...a)) - 1], all = [...shape.parts, ...shape.paints], np = shape.parts.length, nv = skin.places.length / 3;
    const table = new Float32Array(all.length * 28);
    all.forEach((o, y) => table.set([...o.a, o.type, ...o.b, o.ra, ...linear(o.colour), o.rb, ...linear(o.second), o.pattern, ...(o.turn ? rotation(o.turn) : [1, 0, 0, 0, 1, 0, 0, 0, 1]).reduce((r, v, i) => (r.push(v), i % 3 === 2 && r.push(i === 2 ? +!!o.face : 0), r), [])], y * 28));
    const near = new Uint8Array(nv * 4).fill(255), paint = new Uint8Array(nv * 4).fill(255);
    for (let v = 0; v < nv; v++) {
      const at = skin.places.subarray ? skin.places.subarray(3 * v, 3 * v + 3) : skin.places.slice(3 * v, 3 * v + 3), found = [];
      for (let i = 0; i < np; i++) { const d = distance(all[i], at[0], at[1], at[2]); if (d < 0.12) found.push([d, i]); }
      found.sort((a, b) => a[0] - b[0]).slice(0, 4).forEach(([, i], k) => (near[4 * v + k] = i));
      for (let i = np, k = 0; i < all.length && k < 4; i++) if (distance(all[i], at[0], at[1], at[2]) < 0.075) paint[4 * v + k++] = i;
    }
    const vao = gl.createVertexArray(), a = (n, size, buf) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, size, gl.FLOAT, false, 0, 0); return buf; };
    gl.bindVertexArray(vao);
    a(0, 3, buffer(gl, new Float32Array(skin.places)));
    const place = a(1, 3, buffer(gl, new Float32Array(skin.places), gl.DYNAMIC_DRAW)), normal = a(2, 3, buffer(gl, new Float32Array(skin.normals), gl.DYNAMIC_DRAW)), slack = a(3, 1, buffer(gl, new Float32Array(nv), gl.DYNAMIC_DRAW));
    for (const [n, data] of [[4, near], [5, paint]]) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer(gl, data)); gl.enableVertexAttribArray(n); gl.vertexAttribIPointer(n, 4, gl.UNSIGNED_BYTE, 0, 0); }
    buffer(gl, new Uint32Array(skin.triangles), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    const parts = texture(gl, { width: 7, height: all.length, data: table, inner: gl.RGBA32F, type: gl.FLOAT, smooth: false });
    const drawn = face(shape.head), print = texture(gl, { width: drawn.width, height: drawn.height, data: drawn, inner: gl.SRGB8_ALPHA8, mips: true });
    // The lamps hang on the points of the skin around them
    const lamps = shape.lamps.map((l) => { const d = Array.from({ length: nv }, (_, v) => [Math.hypot(skin.places[3 * v] - l[0], skin.places[3 * v + 1] - l[1], skin.places[3 * v + 2] - l[2]), v]).sort((p, q) => p[0] - q[0]); return d.filter((_, i) => i % 5 === 0).slice(0, 60).map(([, v]) => v); });
    return { vao, own, place, normal, slack, parts, print, lamps, count: skin.triangles.length, head: [...shape.head.at, shape.head.r], colour: glow(shape) };
  }

  // Gives back what a figure held on the graphics card
  drop(f) { const { gl } = this; gl.deleteVertexArray(f.vao); f.own.forEach((b) => gl.deleteBuffer(b)); gl.deleteTexture(f.parts); gl.deleteTexture(f.print); }

  // places, normals, slack: the numbers from the physics
  move(f, places, normals, slack) {
    const { gl } = this;
    for (const [b, d] of [[f.place, places], [f.normal, normals], [f.slack, slack]]) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); }
    f.lampAt = f.lamps.map((list) => { const m = [0, 0, 0]; for (const v of list) for (let i = 0; i < 3; i++) m[i] += places[3 * v + i] / list.length; m[1] = Math.max(0.07, m[1]); return m; });
  }

  begin(view, eye, time) {
    const { gl, shader: { p, at } } = this;
    gl.useProgram(p); gl.uniformMatrix4fv(at.view, false, view); gl.uniform3fv(at.eye, eye); if (at.time) gl.uniform1f(at.time, time);
    gl.uniform1i(at.parts, 0); gl.uniform1i(at.print, 1);
  }

  // stand: [x, z, turn]. light: 0 to 1, the lamps. dust: 0 to 1, days of snow
  draw(f, stand, light = 1, dust = 0, mark = 0) {
    const { gl, shader: { at } } = this, sn = Math.sin(stand[2]), cs = Math.cos(stand[2]);
    gl.uniform4f(at.stand, stand[0], stand[1], sn, cs); gl.uniform4fv(at.head, f.head); gl.uniform1f(at.dust, dust); gl.uniform1f(at.mark, mark);
    const lamp = new Float32Array(12);
    f.lampAt?.forEach((l, i) => lamp.set([l[0] * cs + l[2] * sn + stand[0], l[1], l[2] * cs - l[0] * sn + stand[1], light * [1, 1.15, 0.8][i]], 4 * i));
    gl.uniform4fv(at.lamp, lamp);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.parts); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, f.print);
    gl.bindVertexArray(f.vao); gl.drawElements(gl.TRIANGLES, f.count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
  }
}

// The colour of the light a figure throws on the snow: its panels by their size
function glow(shape) {
  const sum = [0, 0, 0]; let all = 0;
  for (const o of shape.parts) { const size = o.type === 1 ? (o.ra + o.rb) * Math.hypot(...o.a.map((v, i) => v - o.b[i])) : o.type === 2 ? 6 * o.ra * o.rb : 2 * (o.b[0] * o.b[1] + o.b[1] * o.b[2] + o.b[0] * o.b[2]); linear(o.colour).forEach((v, i) => (sum[i] += v * size)); all += size; }
  return sum.map((v) => v / all);
}
