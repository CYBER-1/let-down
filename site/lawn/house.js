// The house behind the lawn. Blender drew it once, with its lights kept apart, and measured how far away every dot is.
// Here it stands as a relief, so that it moves rightly when you walk along the lawn, and its lights can blink.

import { program, texture, buffer } from './gl.js';

const RELIEF = [`
layout(location=0) in vec2 at; layout(location=1) in vec2 deep; uniform mat4 view; uniform vec4 frame; uniform float near; out vec2 uv; out vec3 W;
void main() { uv = at; float far = mix(deep.x, deep.y, near); vec2 t = vec2(mix(frame.x, frame.y, at.x), mix(frame.w, frame.z, at.y)); W = vec3(t.x * far, 1.7 + t.y * far, 9. - far); gl_Position = view * vec4(W, 1.); }`, `
in vec2 uv; in vec3 W; layout(location=0) out vec4 dot0;
uniform sampler2D a, b, c, d, e; uniform float power[5]; uniform float time, near;
vec3 light(vec4 t) { vec3 y = min(t.rgb * t.rgb, .982); return y / (1. - y); }
// Close to somebody the house lies out of focus: every dot is the mean of a small disc, in light, so that bulbs become discs too
vec3 seenAt(sampler2D t) {
  if (near < .02) return light(texture(t, uv));
  vec3 x = light(texture(t, uv, 2. * near));
  for (int i = 0; i < 9; i++) { float k = float(i), r = sqrt((k + .7) / 9.) * near * .0052, w = k * 2.39996; x += light(texture(t, uv + r * vec2(cos(w), 2.2 * sin(w)), 2. * near)); }
  return x / 10.;
}
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 n = texture(e, uv); vec3 one = seenAt(b), two = seenAt(c), sign1 = seenAt(d);
  float who = h(floor(uv * vec2(210., 92.))), wink = .82 + .30 * sin(time * (1.3 + 2.2 * who) + who * 40.);
  one *= mix(1., wink, smoothstep(1.2, 4., max(one.r, max(one.g, one.b)))); two *= mix(1., wink, smoothstep(1.2, 4., max(two.r, max(two.g, two.b))));
  vec3 x = seenAt(a) * power[0] + one * power[1] + two * power[2] + sign1 * power[3] + seenAt(e) * power[4];
  float seen = n.a * smoothstep(-4.4, -6.2, W.z);
  dot0 = vec4(min(x, 9.) * seen, seen);
}`];

// The same distances without edges. Trees and candy canes tear when you look past them from close by; on this version nothing does.
function smooth(from, nx, ny, r) {
  let a = Float32Array.from(from, (v) => Math.min(v, 26)), b = new Float32Array(nx * ny);
  const line = (src, to, n, step, many, next) => { for (let m = 0; m < many; m++) { const s = m * next; let sum = 0; for (let i = -r; i <= r; i++) sum += src[s + Math.min(n - 1, Math.max(0, i)) * step]; for (let i = 0; i < n; i++) { to[s + i * step] = sum / (2 * r + 1); sum += src[s + Math.min(n - 1, i + r + 1) * step] - src[s + Math.max(0, i - r) * step]; } } };
  for (let k = 0; k < 2; k++) { line(a, b, nx, 1, ny, nx); line(b, a, ny, nx, nx, 1); }
  return a;
}

export class House {
  static async load(gl, from) {
    const about = await (await fetch(`${from}/house.json`)).json();
    const picture = async (name) => createImageBitmap(await (await fetch(`${from}/${name}`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const [far, lawn, ...light] = await Promise.all(['far.png', 'lawn.png', ...about.groups.map((g) => `${g}.webp`)].map(picture));
    return new House(gl, about, far, lawn, light);
  }

  constructor(gl, about, far, lawn, light) {
    this.gl = gl; this.about = about; this.power = [1, 1, 1, 1, 1];
    this.shader = program(gl, ...RELIEF, 'house');
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.light = light.map((p) => texture(gl, { width: p.width, height: p.height, data: p, mips: true }));
    this.lawn = texture(gl, { width: lawn.width, height: lawn.height, data: lawn });
    const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(far.width, far.height) : Object.assign(document.createElement('canvas'), { width: far.width, height: far.height }), g = c.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    g.drawImage(far, 0, 0);
    const px = g.getImageData(0, 0, far.width, far.height).data, { nx, ny } = about, data = new Float32Array(nx * ny * 4), index = [], deep = new Float32Array(nx * ny);
    for (let k = 0; k < nx * ny; k++) deep[k] = Math.max(1, (px[4 * k] * 256 + px[4 * k + 1]) / 1000);
    const flat = smooth(deep, nx, ny, Math.round(nx / 16));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; data.set([i / (nx - 1), j / (ny - 1), deep[k], flat[k]], 4 * k); if (i && j) index.push(k - nx - 1, k - nx, k, k - nx - 1, k, k - 1); }
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    buffer(gl, data); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    buffer(gl, new Uint32Array(index), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
    this.count = index.length;
  }

  draw(scene, time) {
    const { gl, shader: { p, at }, about } = this;
    gl.useProgram(p); gl.uniformMatrix4fv(at.view, false, scene.view); gl.uniform4f(at.frame, about.left, about.right, about.low, about.high); gl.uniform1fv(at.power, this.power); gl.uniform1f(at.time, time); gl.uniform1f(at.near, this.near ?? 0);
    this.light.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at['abcde'[i]], i); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); gl.disable(gl.BLEND);
  }
}
