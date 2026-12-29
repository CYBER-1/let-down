// The lawn for a computer that can't draw it. Nobody moves, and everything else works: the signs stand in rows over a
// still picture of the house, and the boxes, the letters and the garage are the same.

export class Plain {
  constructor() { this.stands = new Map(); this.crew = []; this.time = 0; this.scene = { house: { power: [] }, spot: () => ({ x: 0, y: 0, metre: 100 }) }; }
  async add(id) { const s = { id, at: [0, 0], figure: true, air: 0, want: 0 }; this.stands.set(id, s); return s; }
  remove(id) { this.stands.delete(id); }
  air(id, want) { const s = this.stands.get(id); if (s) s.air = s.want = want; }
  size(w, h) { this.aspect = w / h; }
  frame() {} overview() {} closeup() {} jump() {} poke() {} lights() {} tick() {}
}
