// The lawn at night: sky, house, snow, inflatables, falling snow, and the glow around everything that shines.

import { program, texture, buffer, perspective, lookAt, times, NOISE, TAME } from './gl.js';
import { Nylon } from './nylon.js';
import { House } from './house.js';

const FULL = `out vec2 uv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const SNOW = [`
layout(location=0) in vec2 at; uniform mat4 view; out vec3 W; void main() { W = vec3(at.x, 0., at.y); gl_Position = view * vec4(W, 1.); }`, `
in vec3 W; layout(location=0) out vec4 dot0;
uniform vec3 eye; uniform int many; uniform vec4 body[16], shine[16]; uniform float time, power[5]; uniform sampler2D lawn;
${NOISE}${TAME}
vec3 lit(vec2 p, int g) { vec2 u = vec2(clamp((p.x + 16.) / 32., .004, .996), (float(g) + clamp((11. - p.y) / 20., .006, .994)) / 5.); vec3 y = texture(lawn, vec2(u.x, (float(g) + 1. - clamp((11. - p.y) / 20., .006, .994)) / 5.)).rgb; y = min(y * y, .98); return y / (1. - y) * .25; }
float land(vec2 p) { return noise2(p * .55) * .16 + noise2(p * 1.9 + 7.) * .05 + noise2(p * 6.3) * .013; }
void main() {
  vec2 p = W.xz; float far = length(eye - W), e = .02 + far * .004;
  float h = land(p), hx = land(p + vec2(e, 0.)), hz = land(p + vec2(0., e));
  vec3 n = normalize(vec3((h - hx) / e, 1.35, (h - hz) / e)), v = normalize(eye - W);
  vec3 snow = vec3(.80, .86, .98);
  // Night light, the street lamp, and the house behind
  // The house and the street lamp: Blender measured their light on this lawn, seen from above
  vec3 hl = normalize(vec3(clamp(p.x * .6, -5., 5.) - p.x, 3.4, -9.6 - p.y)), sl = normalize(vec3(-6.5, 5.2, 8.5) - W);
  float a = max(dot(n, hl), 0.) / max(hl.y, .2), b = max(dot(n, sl), 0.) / max(sl.y, .2);
  vec3 c = (lit(p, 0) * power[0] + lit(p, 1) * power[1] + lit(p, 2) * power[2] + lit(p, 3) * power[3]) * mix(1., a, .8) + lit(p, 4) * power[4] * mix(1., b, .8);
  // Every inflatable throws its colour on the snow, and keeps the sky off the ground it stands on
  float dark = 1.;
  for (int i = 0; i < many; i++) {
    vec2 d = p - body[i].xy; float dd = dot(d, d), r = body[i].w;
    vec3 to = vec3(-d.x, .30 + body[i].z * .35, -d.y); float face1 = max(dot(n, normalize(to)), 0.);
    c += snow * shine[i].rgb * shine[i].w * face1 * .95 / (dd * 1.15 + .30 + body[i].z * .18);
    dark *= 1. - .82 * exp(-dd / (r * r));
  }
  c *= dark;
  // Single crystals that catch a light as you move
  vec2 g = p * 95.; float spark = hash2(floor(g)), near1 = smoothstep(9., 2.5, far);
  float turn = fract(spark * 17. + dot(floor(eye.xz * 14.), vec2(.13, .37)));
  c += step(.9965, spark) * smoothstep(.82, 1., turn) * near1 * (c * 26. + .05) * smoothstep(.5, .1, length(fract(g) - .5));
  dot0 = vec4(tame(c), 1.);
}`];

const SKY = [FULL, `
in vec2 uv; layout(location=0) out vec4 dot0; uniform mat4 back; uniform vec3 eye; uniform float time;
${NOISE}${TAME}
void main() {
  vec4 q = back * vec4(uv * 2. - 1., 1., 1.); vec3 d = normalize(q.xyz / q.w - eye);
  vec3 c = mix(vec3(.022, .022, .055), vec3(.003, .005, .020), smoothstep(-.02, .42, d.y));
  c += vec3(.045, .024, .017) * exp(-max(d.y, 0.) * 9.);
  float cloud = noise2(d.xz / (d.y + .28) * 1.3 + time * .004) * .6 + noise2(d.xz / (d.y + .28) * 3.1) * .4;
  c += vec3(.012, .011, .022) * smoothstep(.45, .9, cloud) * smoothstep(0., .2, d.y);
  vec2 g = vec2(atan(d.x, -d.z), asin(d.y)) * 130.; float s = hash2(floor(g));
  c += step(.9955, s) * smoothstep(.45, .0, length(fract(g) - .5)) * (.35 + .65 * hash2(floor(g) + 9.)) * smoothstep(.12, .5, d.y) * (1. - smoothstep(.4, .7, cloud));
  dot0 = vec4(tame(c), 1.);
}`];

const FLAKES = [`
uniform mat4 view; uniform vec3 eye; uniform float time, dot1; uniform vec2 wind; out float soft; out float glow1;
float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  float i = float(gl_VertexID); vec3 box = vec3(22., 7., 20.);
  vec3 p = vec3(h(i), h(i + .37), h(i + .71)) * box, sway = vec3(sin(time * (.5 + h(i + .9)) + i), 0., cos(time * (.4 + h(i + .2)) + i * 1.7)) * .16;
  p.y -= time * (.42 + .4 * h(i + .5)); p.xz += wind * time * .35; p += sway;
  vec3 mid = vec3(eye.x, 3.2, eye.z - 6.); p = mod(p - mid + box * .5, box) - box * .5 + mid;
  vec4 q = view * vec4(p, 1.); gl_Position = p.y < .02 ? vec4(2., 2., 2., 1.) : q;
  float size = (.010 + .014 * h(i + .13)) * dot1 / max(q.w, .05), blur = clamp(1.6 - q.w * .7, 0., 1.);
  gl_PointSize = clamp(size * (1. + 2. * blur), 1.2, 60.); soft = blur; glow1 = clamp(size / 1.2, .12, 1.) * mix(.55, .16, blur);
}`, `
in float soft; in float glow1; layout(location=0) out vec4 dot0;
void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., mix(.25, .7, soft), d) * glow1; dot0 = vec4(vec3(.42, .46, .60) * a, 0.); }`];

const ROPE = [`
layout(location=0) in vec4 at; uniform mat4 view; uniform vec3 eye; out float t; out float w0;
uniform vec3 a[16], b[16]; uniform float sag[16];
void main() {
  int i = gl_InstanceID; t = at.x; vec3 p = mix(a[i], b[i], t); p.y -= sag[i] * 4. * t * (1. - t); p.y = max(p.y, .02);
  vec3 q = mix(a[i], b[i], t + .02); q.y -= sag[i] * 4. * (t + .02) * (1. - t - .02); vec3 side = normalize(cross(q - p, eye - p));
  float wide = max(.0035, length(eye - p) * .0008); w0 = .0035 / wide; gl_Position = view * vec4(p + side * at.y * wide, 1.);
}`, `
in float t; in float w0; layout(location=0) out vec4 dot0; uniform vec3 colour; ${TAME} void main() { dot0 = vec4(tame(colour * (.35 + .65 * w0)), 1.); }`];

const DOWN = `in vec2 uv; uniform sampler2D from; uniform vec2 px; uniform float first; layout(location=0) out vec4 dot0;
${TAME}
vec3 t(vec2 o) { vec3 c = texture(from, uv + o * px).rgb; if (first < .5) return c; c = free(c); return c / (1. + max(c.r, max(c.g, c.b)) * .22); }
void main() { vec3 c = t(vec2(0.)) * .125 + (t(vec2(-1., -1.)) + t(vec2(1., -1.)) + t(vec2(-1., 1.)) + t(vec2(1., 1.))) * .125 + (t(vec2(-2., -2.)) + t(vec2(2., -2.)) + t(vec2(-2., 2.)) + t(vec2(2., 2.))) * .03125 + (t(vec2(0., -2.)) + t(vec2(0., 2.)) + t(vec2(-2., 0.)) + t(vec2(2., 0.))) * .0625; dot0 = vec4(c, 1.); }`;
const UP = `in vec2 uv; uniform sampler2D from; uniform vec2 px; uniform float much; layout(location=0) out vec4 dot0;
void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(from, uv + vec2(x, y) * px).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.; dot0 = vec4(c * much, 1.); }`;
const LAST = `in vec2 uv; uniform sampler2D from, glow; uniform vec2 px; uniform float time, open; layout(location=0) out vec4 dot0;
${NOISE}${TAME}
vec3 film(vec3 x) { x *= 1.32; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 c = free(texture(from, uv).rgb) + texture(glow, uv).rgb * .034; vec2 m = uv - .5; m.x *= min(1.6, px.y / px.x) * .75;
  c *= (1. - .55 * dot(m, m)) * open; c = film(c); c = mix(vec3(dot(c, vec3(.25, .65, .1))), c, 1.12);
  c = pow(max(c, 0.), vec3(1. / 2.2)); c += (hash2(gl_FragCoord.xy + fract(time) * 61.) - .5) * .014; dot0 = vec4(c, 1.);
}`;

export class Scene {
  constructor(canvas, { dots = Math.min(2, globalThis.devicePixelRatio || 1), many = 4 } = {}) {
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('no WebGL2');
    this.canvas = canvas; this.dots = dots; this.deep = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    this.samples = Math.min(many, gl.getParameter(gl.MAX_SAMPLES));
    this.nylon = new Nylon(gl);
    this.sky = program(gl, ...SKY, 'sky'); this.snow = program(gl, ...SNOW, 'snow'); this.flakes = program(gl, ...FLAKES, 'flakes'); this.rope = program(gl, ...ROPE, 'rope');
    this.down = program(gl, FULL, DOWN, 'down'); this.up = program(gl, FULL, UP, 'up'); this.last = program(gl, FULL, LAST, 'last');
    this.none = gl.createVertexArray();
    const quad = (points) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); buffer(gl, new Float32Array(points)); gl.enableVertexAttribArray(0); return v; };
    this.ground = quad([-60, 20, 60, 20, -60, -8.9, 60, -8.9]); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const strip = []; for (let i = 0; i <= 14; i++) strip.push(i / 14, -1, 0, 0, i / 14, 1, 0, 0);
    this.line = quad(strip); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    this.house = null; this.dark = texture(gl, { width: 1, height: 1, data: new Uint8Array([40, 44, 60, 255]) });
  }

  async build(from) { this.house = await House.load(this.gl, from); }

  size(w, h) {
    const { gl } = this, W = Math.max(2, Math.round(w * this.dots)), H = Math.max(2, Math.round(h * this.dots));
    if (this.W === W && this.H === H) return;
    this.W = W; this.H = H; this.canvas.width = W; this.canvas.height = H;
    for (const t of [this.flat, ...(this.steps ?? []).map((s) => s.t)]) if (t) gl.deleteTexture(t);
    const inner = this.deep ? gl.RGBA16F : gl.RGBA8, type = this.deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const target = (w, h) => { const t = texture(gl, { width: w, height: h, inner, type }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    this.whole = target(W, H); this.flat = this.whole.t;
    this.many ??= gl.createFramebuffer(); this.colour ??= gl.createRenderbuffer(); this.depth ??= gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.colour); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, inner, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.colour);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    this.steps = []; for (let k = 0, a = W >> 1, b = H >> 1; k < 6 && Math.min(a, b) > 4; k++, a >>= 1, b >>= 1) this.steps.push(target(a, b));
  }

  // What the camera sees. eye and at in metres; wide: the angle of view from left to right or top to bottom, whichever is smaller
  aim(eye, at, angle = 0.62) {
    const aspect = this.W / this.H, up = aspect > 1 ? angle : 2 * Math.atan(Math.tan(angle / 2) / aspect);
    this.eye = eye; this.view = times(perspective(up, aspect, 0.1, 90), lookAt(eye, at)); this.fov = up;
  }

  // Where a place on the lawn is in the picture, in CSS dots, and how large a metre is there
  spot([x, y, z]) {
    const m = this.view, w = m[3] * x + m[7] * y + m[11] * z + m[15], X = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    return { x: ((X + 1) / 2) * (this.W / this.dots), y: ((1 - Y) / 2) * (this.H / this.dots), metre: this.H / this.dots / (2 * Math.tan(this.fov / 2) * w), behind: w < 0 };
  }

  // stands: [{ figure, at: [x, z, turn], light, dust, mark, ropes: [[from, to, sag]], high }]
  draw({ stands = [], time = 0, wind = [0.3, 0], open = 1 }) {
    const { gl } = this, back = invert(this.view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.many); gl.viewport(0, 0, this.W, this.H);
    gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    const use = ({ p, at }) => { gl.useProgram(p); return at; };

    gl.disable(gl.DEPTH_TEST);
    let u = use(this.sky); gl.uniformMatrix4fv(u.back, false, back); gl.uniform3fv(u.eye, this.eye); gl.uniform1f(u.time, time); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);

    u = use(this.snow); gl.uniformMatrix4fv(u.view, false, this.view); gl.uniform3fv(u.eye, this.eye); gl.uniform1fv(u.power, this.house?.power ?? [0, 0, 0, 0, 1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.house?.lawn ?? this.dark); gl.uniform1i(u.lawn, 0);
    const near = stands.slice(0, 16), body = new Float32Array(64), shine = new Float32Array(64);
    near.forEach((s, i) => { const [x, z, turn] = s.at, m = s.figure.lampAt?.[0] ?? [0, 0, 0], q = s.figure.lampAt?.[1] ?? m, mx = (m[0] + q[0]) / 2, mz = (m[2] + q[2]) / 2; body.set([x + mx * Math.cos(turn) + mz * Math.sin(turn), z + mz * Math.cos(turn) - mx * Math.sin(turn), s.high ?? 2.4, 0.42 + 0.2 * (1 - Math.min(1, (s.high ?? 2.4) / 2))], 4 * i); shine.set([...s.figure.colour, (s.light ?? 1) * 0.42], 4 * i); });
    gl.uniform1i(u.many, near.length); if (near.length) { gl.uniform4fv(u.body, body); gl.uniform4fv(u.shine, shine); }
    gl.bindVertexArray(this.ground); gl.depthMask(false); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
    this.house?.draw(this, time);

    this.nylon.begin(this.view, this.eye, time);
    for (const s of stands) this.nylon.draw(s.figure, s.at, s.light, s.dust, s.mark);

    u = use(this.rope); gl.uniformMatrix4fv(u.view, false, this.view); gl.uniform3fv(u.eye, this.eye); gl.uniform3f(u.colour, 0.16, 0.13, 0.11); gl.bindVertexArray(this.line);
    for (const s of stands) if (s.ropes?.length) {
      gl.uniform3fv(u.a, s.ropes.flatMap((r) => r[0])); gl.uniform3fv(u.b, s.ropes.flatMap((r) => r[1])); gl.uniform1fv(u.sag, s.ropes.map((r) => r[2]));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 30, s.ropes.length);
    }

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE); gl.depthMask(false);
    u = use(this.flakes); gl.uniformMatrix4fv(u.view, false, this.view); gl.uniform3fv(u.eye, this.eye); gl.uniform1f(u.time, time); gl.uniform2fv(u.wind, wind); gl.uniform1f(u.dot1, this.H / (2 * Math.tan(this.fov / 2)));
    gl.bindVertexArray(this.none); gl.drawArrays(gl.POINTS, 0, 2200);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.whole.f); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const pass = (prog, from, to, more = {}) => { const v = use(prog); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to?.w ?? this.W, to?.h ?? this.H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from.t); gl.uniform1i(v.from, 0); gl.uniform2f(v.px, 1 / from.w, 1 / from.h); for (const [k, x] of Object.entries(more)) if (v[k]) gl.uniform1f(v[k], x); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const { steps } = this;
    steps.forEach((s, i) => pass(this.down, i ? steps[i - 1] : { ...this.whole }, s, { first: i ? 0 : 1 }));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = steps.length - 1; i > 0; i--) pass(this.up, steps[i], steps[i - 1], { much: 0.85 }); gl.disable(gl.BLEND);
    use(this.last); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, steps[0].t); gl.uniform1i(this.last.at.glow, 1);
    pass(this.last, this.whole, null, { time, open });
  }
}

function invert(m) {
  const o = new Float32Array(16), a = Array.from({ length: 4 }, (_, r) => [0, 1, 2, 3].map((c) => m[4 * c + r]).concat([0, 1, 2, 3].map((c) => +(c === r))));
  for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; for (let c = 0; c < 8; c++) a[i][c] /= d; for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; for (let c = 0; c < 8; c++) a[r][c] -= f * a[i][c]; } }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[4 * c + r] = a[r][4 + c];
  return o;
}
