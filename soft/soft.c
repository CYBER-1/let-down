// One inflatable: a closed skin of nylon, a blower, some wind and a lawn to fall on.
//
// Position based dynamics with small steps: every step moves the points by gravity, wind and air pressure, and then
// pulls each thread of the skin back to its length. Nylon can't be stretched but folds easily, so a thread that has
// become too short gets only a little push. The rest, the nodding, the buckling and the lying down, comes by itself:
// the blower's pressure is all that holds the skin up.

#include <wasm_simd128.h>

#define EXPORT(name) __attribute__((export_name(#name)))
typedef float f32;
typedef unsigned int u32;

extern unsigned char __heap_base;
static unsigned long top = 0;

static void *take(unsigned long bytes) {
  if (!top) top = (unsigned long)&__heap_base;
  top = (top + 15) & ~15ul;
  unsigned long at = top;
  top += bytes;
  unsigned long pages = (top + 65535) >> 16, have = __builtin_wasm_memory_size(0);
  if (pages > have) __builtin_wasm_memory_grow(0, pages - have);
  return (void *)at;
}

#define ROPES 4
#define BONES 64
#define TALL 3.2f

typedef struct {
  u32 nv, nt, ne, npin, nfar;
  f32 *p, *q, *v, *n;        // place, place before, speed, normal: 3 numbers a point
  f32 *w;                    // 1 / mass
  f32 *rest;                 // length of each thread
  f32 *slack;                // for each point: how much too short its threads are (this is where the skin wrinkles)
  f32 *share;                // threads at each point
  u32 *tri, *edge, *pin;
  f32 *home;                 // where the pinned points belong
  u32 *far; f32 *reach;      // strings between points that are further apart: nothing stretches beyond its cut
  f32 *cut, *goal;           // every point as it was cut, and where the figure's posture wants it now
  f32 gas, volume, full, pressure, lowest, highest;
  f32 spine[(BONES + 1) * 4];  // for heights 0 to TALL: how high and how far forward the back is, sine and cosine of its lean
  u32 rope[ROPES]; f32 stake[ROPES * 3], length[ROPES];
} Skin;

EXPORT(make) Skin *make(u32 nv, u32 nt, u32 ne, u32 npin, u32 nfar) {
  Skin *s = take(sizeof(Skin));
  __builtin_memset(s, 0, sizeof(Skin));
  s->nv = nv; s->nt = nt; s->ne = ne; s->npin = npin; s->nfar = nfar;
  s->p = take(nv * 12); s->q = take(nv * 12); s->v = take(nv * 12); s->n = take(nv * 12);
  s->w = take(nv * 4); s->slack = take(nv * 4); s->share = take(nv * 4);
  s->rest = take(ne * 4); s->tri = take(nt * 12); s->edge = take(ne * 8);
  s->pin = take(npin * 4 + 4); s->home = take(npin * 12 + 4);
  s->cut = take(nv * 12); s->goal = take(nv * 12);
  s->far = take(nfar * 8 + 4); s->reach = take(nfar * 4 + 4);
  for (u32 i = 0; i < ROPES; i++) s->rope[i] = 0xffffffff;
  return s;
}

EXPORT(where) void *where(Skin *s, int what) {
  void *all[] = {s->p, s->v, s->n, s->w, s->rest, s->tri, s->edge, s->pin, s->home, s->slack, &s->gas, s->rope, s->stake, s->length, s->far, s->goal, s->cut, s->spine};
  return all[what];
}

EXPORT(forget) void forget(void) { top = 0; }

static f32 volume(const Skin *s) {
  const f32 *p = s->p;
  f32 v = 0;
  for (u32 k = 0; k < s->nt; k++) {
    const f32 *a = p + 3 * s->tri[3 * k], *b = p + 3 * s->tri[3 * k + 1], *c = p + 3 * s->tri[3 * k + 2];
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v / 6;
}

// Call once the points, the threads and the triangles are in place.
EXPORT(sew) void sew(Skin *s, f32 weight) {
  __builtin_memcpy(s->cut, s->p, s->nv * 12);
  __builtin_memset(s->v, 0, s->nv * 12);
  __builtin_memset(s->w, 0, s->nv * 4);
  __builtin_memset(s->share, 0, s->nv * 4);
  for (u32 k = 0; k < s->nt; k++) {
    const u32 *t = s->tri + 3 * k;
    const f32 *a = s->p + 3 * t[0], *b = s->p + 3 * t[1], *c = s->p + 3 * t[2];
    f32 ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    f32 x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, m = weight * __builtin_sqrtf(x * x + y * y + z * z) / 6;
    for (int i = 0; i < 3; i++) s->w[t[i]] += m;                  // the mass first, turned over below
  }
  for (u32 i = 0; i < s->nv; i++) s->w[i] = s->w[i] > 0 ? 1 / s->w[i] : 0;
  for (u32 e = 0; e < s->ne; e++) {
    const f32 *a = s->p + 3 * s->edge[2 * e], *b = s->p + 3 * s->edge[2 * e + 1];
    f32 x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2];
    s->rest[e] = __builtin_sqrtf(x * x + y * y + z * z);
    s->share[s->edge[2 * e]] += 1; s->share[s->edge[2 * e + 1]] += 1;
  }
  for (u32 e = 0; e < s->nfar; e++) {
    const f32 *a = s->p + 3 * s->far[2 * e], *b = s->p + 3 * s->far[2 * e + 1];
    f32 x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2];
    s->reach[e] = __builtin_sqrtf(x * x + y * y + z * z);
  }
  s->full = volume(s);
  s->gas = s->full;
}

// The air inside can't be squeezed: at the few hundredths of a percent above the air outside that a blower makes, its
// volume is the same wherever it goes. So the air is one rule for the whole skin (its volume is `gas`), solved for all
// points at once, and the pressure is whatever that takes.
//
// An inflatable that loses air bows before it falls: first the head, then the waist, then the knees. The page gives the
// line of the back for that (`spine`), and every point is drawn softly towards its place on the bowed figure.
EXPORT(pose) void pose(Skin *s, f32 bx, f32 bz) {
  for (u32 i = 0; i < s->nv; i++) {
    const f32 *a = s->cut + 3 * i; f32 *o = s->goal + 3 * i;
    f32 at = a[1] * (BONES / TALL); if (at < 0) at = 0; if (at > BONES - 0.001f) at = BONES - 0.001f;
    const u32 k = (u32)at; const f32 t = at - k, *m = s->spine + 4 * k, *n = m + 4;
    f32 up = m[0] + (n[0] - m[0]) * t, on = m[1] + (n[1] - m[1]) * t, sn = m[2] + (n[2] - m[2]) * t, cs = m[3] + (n[3] - m[3]) * t;
    f32 fore = a[0] * bx + a[2] * bz, side = a[2] * bx - a[0] * bz;
    up -= fore * sn; on += fore * cs;
    o[0] = bx * on - bz * side; o[1] = up > 0.01f ? up : 0.01f; o[2] = bz * on + bx * side;
  }
}

// want: how much air there should be, in skins full. rate: how fast it comes or goes, in skins full a second.
// push: the most pressure the blower makes (Pa). fold: how much a thread minds being too short.
EXPORT(step) void step(Skin *s, f32 dt, int parts, f32 want, f32 rate, f32 push, f32 wx, f32 wz, f32 fold, f32 rub, f32 fall, f32 hold, f32 calm) {
  const f32 h = dt / parts, drag = 1.1f * h, g = fall * h;
  f32 *p = s->p, *q = s->q, *v = s->v, *n = s->n;
  const f32 *aim = s->goal, still = 1 / (1 + calm * h);
  const u32 nv = s->nv, ne = s->ne;
  for (int part = 0; part < parts; part++) {
    f32 goal = want * s->full, most = rate * s->full * h, more = goal - s->gas;
    s->gas += more > most ? most : more < -most ? -most : more;

    for (u32 i = 0; i < nv; i++) {
      f32 *a = v + 3 * i, high = p[3 * i + 1];
      f32 gust = high > 0 ? (high < 1.6f ? high * 0.625f : 1) : 0;
      a[0] += (wx * gust - a[0]) * drag; a[1] += -g - a[1] * drag; a[2] += (wz * gust - a[2]) * drag;
      const f32 k = hold * h * (1 - 0.22f * s->cut[3 * i + 1]);       // the head is looser than the boots
      a[0] = (a[0] + (aim[3 * i] - p[3 * i]) * k) * still; a[1] = (a[1] + (aim[3 * i + 1] - high) * k) * still; a[2] = (a[2] + (aim[3 * i + 2] - p[3 * i + 2]) * k) * still;
      f32 fast = a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
      if (fast > 36) { fast = 6 / __builtin_sqrtf(fast); a[0] *= fast; a[1] *= fast; a[2] *= fast; }
      q[3 * i] = p[3 * i]; q[3 * i + 1] = high; q[3 * i + 2] = p[3 * i + 2];
      p[3 * i] += a[0] * h; p[3 * i + 1] += a[1] * h; p[3 * i + 2] += a[2] * h;
    }

    // The air: every point moves along its share of the surface until the volume is right.
    __builtin_memset(n, 0, nv * 12);
    f32 vol = 0;
    for (u32 k = 0; k < s->nt; k++) {
      const u32 *t = s->tri + 3 * k;
      const u32 i = 3 * t[0], j = 3 * t[1], l = 3 * t[2];
      f32 ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2], vx = p[l] - p[i], vy = p[l + 1] - p[i + 1], vz = p[l + 2] - p[i + 2];
      f32 x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      vol += p[i] * x + p[i + 1] * y + p[i + 2] * z;
      n[i] += x; n[i + 1] += y; n[i + 2] += z; n[j] += x; n[j + 1] += y; n[j + 2] += z; n[l] += x; n[l + 1] += y; n[l + 2] += z;
    }
    vol /= 6;
    f32 sum = 0;
    for (u32 i = 0; i < nv; i++) { const f32 *a = n + 3 * i; sum += s->w[i] * (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
    f32 lambda = (s->gas - vol) * 6 / (sum + 1e-9f), limit = push * h * h / 6;
    if (lambda > limit) lambda = limit;
    if (lambda < -limit) lambda = -limit;
    s->volume = vol; s->pressure = lambda * 6 / (h * h);
    for (u32 i = 0; i < nv; i++) { const f32 c = lambda * s->w[i]; p[3 * i] += n[3 * i] * c; p[3 * i + 1] += n[3 * i + 1] * c; p[3 * i + 2] += n[3 * i + 2] * c; }

    // The strings, long ones first: they carry the weight from the hat down to the boots in a few steps.
    for (u32 e = 0; e < s->nfar; e++) {
      const u32 i = s->far[2 * e], j = s->far[2 * e + 1];
      f32 *a = p + 3 * i, *b = p + 3 * j;
      f32 x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], len = x * x + y * y + z * z, r = s->reach[e];
      if (len <= r * r) continue;
      len = __builtin_sqrtf(len);
      f32 wa = s->w[i], wb = s->w[j], c = (len - r) / (len * (wa + wb));
      f32 ca = c * wa, cb = c * wb;
      a[0] += x * ca; a[1] += y * ca; a[2] += z * ca;
      b[0] -= x * cb; b[1] -= y * cb; b[2] -= z * cb;
    }

    // The threads. Every second step from the other end, so that no side is favoured.
    for (u32 k = 0; k < ne; k++) {
      const u32 e = part & 1 ? ne - 1 - k : k, i = s->edge[2 * e], j = s->edge[2 * e + 1];
      f32 *a = p + 3 * i, *b = p + 3 * j;
      f32 x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], len = __builtin_sqrtf(x * x + y * y + z * z) + 1e-9f, r = s->rest[e], off = len - r;
      if (off < 0) off *= fold;
      f32 wa = s->w[i], wb = s->w[j], c = off / (len * (wa + wb));
      f32 ca = c * wa, cb = c * wb;
      a[0] += x * ca; a[1] += y * ca; a[2] += z * ca;
      b[0] -= x * cb; b[1] -= y * cb; b[2] -= z * cb;
    }
    for (int r = 0; r < ROPES; r++) if (s->rope[r] < nv) {
      f32 *a = p + 3 * s->rope[r], *b = s->stake + 3 * r;
      f32 x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], len = __builtin_sqrtf(x * x + y * y + z * z);
      if (len > s->length[r]) { f32 c = 0.5f * (1 - s->length[r] / len); a[0] -= x * c; a[1] -= y * c; a[2] -= z * c; }
    }
    for (u32 k = 0; k < s->npin; k++) {
      f32 *a = p + 3 * s->pin[k], *b = s->home + 3 * k;
      a[0] = b[0]; a[1] = b[1]; a[2] = b[2];
    }
    const f32 back = 1 / h;
    for (u32 i = 0; i < nv; i++) {
      f32 *a = p + 3 * i, *b = q + 3 * i, *c = v + 3 * i;
      if (a[1] < 0.004f) {                                        // the lawn: nothing sinks in, and what lies there hardly slides
        a[1] = 0.004f; a[0] = b[0] + (a[0] - b[0]) * 0.25f; a[2] = b[2] + (a[2] - b[2]) * 0.25f;
      }
      c[0] = (a[0] - b[0]) * back; c[1] = (a[1] - b[1]) * back; c[2] = (a[2] - b[2]) * back;
    }
    // Neighbours rub against each other: takes out the trembling of single points, not the swaying of the whole.
    for (u32 e = 0; e < ne; e++) {
      f32 *a = v + 3 * s->edge[2 * e], *b = v + 3 * s->edge[2 * e + 1];
      f32 x = (b[0] - a[0]) * rub, y = (b[1] - a[1]) * rub, z = (b[2] - a[2]) * rub;
      a[0] += x; a[1] += y; a[2] += z; b[0] -= x; b[1] -= y; b[2] -= z;
    }
  }
}

// Normals and wrinkles for the picture
EXPORT(finish) void finish(Skin *s) {
  f32 *n = s->n, *p = s->p;
  __builtin_memset(n, 0, s->nv * 12);
  __builtin_memset(s->slack, 0, s->nv * 4);
  for (u32 k = 0; k < s->nt; k++) {
    const u32 *t = s->tri + 3 * k;
    const u32 i = 3 * t[0], j = 3 * t[1], l = 3 * t[2];
    f32 ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2], vx = p[l] - p[i], vy = p[l + 1] - p[i + 1], vz = p[l + 2] - p[i + 2];
    f32 x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[i] += x; n[i + 1] += y; n[i + 2] += z; n[j] += x; n[j + 1] += y; n[j + 2] += z; n[l] += x; n[l + 1] += y; n[l + 2] += z;
  }
  for (u32 e = 0; e < s->ne; e++) {
    const u32 i = s->edge[2 * e], j = s->edge[2 * e + 1];
    const f32 *a = p + 3 * i, *b = p + 3 * j;
    f32 x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], too = 1 - __builtin_sqrtf(x * x + y * y + z * z) / s->rest[e];
    if (too > 0) { s->slack[i] += too / s->share[i]; s->slack[j] += too / s->share[j]; }
  }
  s->lowest = 1e9; s->highest = -1e9;
  for (u32 i = 0; i < s->nv; i++) {
    f32 *a = n + 3 * i, len = __builtin_sqrtf(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) + 1e-12f;
    a[0] /= len; a[1] /= len; a[2] /= len;
    if (p[3 * i + 1] > s->highest) s->highest = p[3 * i + 1];
  }
}
