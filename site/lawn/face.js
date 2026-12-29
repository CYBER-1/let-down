// The printed faces. They never change: that is the sad and funny thing about an inflatable that lies on its face.

export function face({ kind = 'person', glasses, brows = 'plain', lips, hair = '#26211f' }, size = 512) {
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size });
  const g = c.getContext('2d'), k = size / 2.5;
  g.translate(size / 2, size / 2); g.scale(k, -k); g.lineCap = g.lineJoin = 'round';
  const oval = (x, y, a, b, fill, turn = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
  const line = (points, wide, colour) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); const [[x, y], ...rest] = points; g.moveTo(x, y); for (const p of rest) p.length === 2 ? g.lineTo(...p) : g.quadraticCurveTo(...p); g.stroke(); };
  const person = kind === 'person', ink = '#17161c', apart = { person: 0.34, bear: 0.36, penguin: 0.37, reindeer: 0.36, gingerbread: 0.36, snowman: 0.34 }[kind] ?? 0.34, level = kind === 'reindeer' ? 0.3 : kind === 'bear' ? 0.22 : 0.14;

  if (person || kind === 'gingerbread' || kind === 'snowman') for (const x of [-1, 1]) { const s = g.createRadialGradient(0.62 * x, -0.2, 0, 0.62 * x, -0.2, 0.25); s.addColorStop(0, 'rgba(255,70,90,.62)'); s.addColorStop(1, 'rgba(255,70,90,0)'); g.fillStyle = s; g.fillRect(0.62 * x - 0.26, -0.46, 0.52, 0.52); }
  for (const x of [-1, 1]) {
    if (kind !== 'snowman') oval(apart * x, level, 0.165, 0.225, '#ffffff');
    oval(apart * x + (kind === 'snowman' ? 0 : 0.02), level - 0.015, kind === 'snowman' ? 0.12 : 0.115, kind === 'snowman' ? 0.14 : 0.17, ink);
    oval(apart * x + 0.055, level + 0.06, 0.042, 0.052, '#ffffff'); oval(apart * x - 0.02, level - 0.08, 0.022, 0.026, '#ffffff');
    if (lips) for (const a of [0.6, 1.0, 1.4]) line([[(apart + 0.13 * Math.cos(a)) * x, level + 0.2 * Math.sin(a)], [(apart + 0.24 * Math.cos(a - 0.1)) * x, level + 0.32 * Math.sin(a)]], 0.035, ink);
    if (glasses) { g.strokeStyle = ink; g.lineWidth = 0.062; g.fillStyle = 'rgba(200,225,255,.22)'; g.beginPath(); g.ellipse(apart * x, level, 0.285, 0.275, 0, 0, 7); g.fill(); g.stroke(); line([[(apart + 0.28) * x, level + 0.05], [1.02 * x, level + 0.14]], 0.05, ink); }
    const b = { plain: [0.42, 0.47], worried: [0.4, 0.56], stern: [0.52, 0.36], up: [0.52, 0.55] }[brows] ?? [0.42, 0.47], up = glasses ? 0.11 : 0;
    line([[(apart + 0.17) * x, level + b[0] - 0.12 + up], [apart * x, level + (b[0] + b[1]) / 2 + up, (apart - 0.15) * x, level + b[1] - 0.12 + up]], person ? 0.085 : 0.065, person ? hair : ink);
  }
  if (glasses) line([[-apart + 0.28, level + 0.04], [0, level + 0.12, apart - 0.28, level + 0.04]], 0.055, ink);

  if (kind === 'snowman') for (let i = -3; i <= 3; i++) oval(0.115 * i, -0.52 + 0.022 * i * i, 0.05, 0.05, ink);
  else if (kind === 'gingerbread' || person) {
    if (lips) { g.fillStyle = '#d3122f'; g.beginPath(); g.moveTo(-0.24, -0.46); g.quadraticCurveTo(-0.1, -0.36, 0, -0.42); g.quadraticCurveTo(0.1, -0.36, 0.24, -0.46); g.quadraticCurveTo(0, -0.72, -0.24, -0.46); g.fill(); line([[-0.2, -0.465], [0, -0.52, 0.2, -0.465]], 0.018, '#7e0a1d'); }
    else { g.fillStyle = '#8f1023'; g.beginPath(); g.moveTo(-0.34, -0.4); g.quadraticCurveTo(0, -0.92, 0.34, -0.4); g.quadraticCurveTo(0, -0.52, -0.34, -0.4); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-0.27, -0.432); g.quadraticCurveTo(0, -0.62, 0.27, -0.432); g.quadraticCurveTo(0, -0.52, -0.27, -0.432); g.fill(); line([[-0.4, -0.36], [-0.34, -0.41]], 0.03, ink); line([[0.4, -0.36], [0.34, -0.41]], 0.03, ink); }
  }
  return c;
}
