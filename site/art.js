// Small drawings, all with the same fat outline as on the box of an inflatable.

const I = '#1b2145', svg = (w, h, inside, more = '') => `<svg viewBox="0 0 ${w} ${h}" fill="none" stroke="${I}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" ${more}>${inside}</svg>`;

export const ART = {
  pump: svg(64, 64, `<path d="M8 54h48" /><path d="M14 54v-7h36v7" fill="#e0262d"/><path d="M17 47 13 24l38-9 3 7-7 25z" fill="#ffd23e"/><path d="M18 41 46 36M17 34l31-7" stroke-width="3"/><path d="M11 24 52 13l1 5-41 11z" fill="#e0262d"/><path d="M47 50c9 0 10-7 10-12" stroke-width="3"/>`),
  letter: svg(64, 64, `<path d="M7 16h50v34H7z" fill="#fffaf0"/><path d="m8 18 24 19 24-19" fill="#ffd23e"/><circle cx="32" cy="37" r="5" fill="#e0262d"/>`),
  plug: svg(64, 64, `<path d="M25 7v12M39 7v12" stroke-width="5"/><path d="M17 19h30v10c0 9-6 14-15 14s-15-5-15-14z" fill="#e0262d"/><path d="M32 43v5c0 6 5 8 10 8h14"/>`),
  garage: svg(64, 64, `<path d="M8 27 32 13l24 14v29H8z" fill="#c99a63"/><path d="M8 27h48" /><path d="M27 27v13l5-4 5 4V27" fill="#ffe9b0"/><path d="M14 48h12" stroke-width="3"/>`),
  board: svg(64, 64, `<path d="M13 12h38v45H13z" fill="#a8703a"/><path d="M18 18h28v34H18z" fill="#fffaf0"/><path d="M24 8h16v9H24z" fill="#cfd6df"/><path d="M24 28h16M24 36h16M24 44h9" stroke-width="3"/>`),
  loud: svg(64, 64, `<path d="M8 25h11l15-12v38L19 39H8z" fill="#ffd23e"/><path d="M42 24c5 4 5 12 0 16M49 17c9 8 9 22 0 30"/>`),
  mute: svg(64, 64, `<path d="M8 25h11l15-12v38L19 39H8z" fill="#fffaf0"/><path d="m43 25 14 14M57 25 43 39"/>`),
  close: svg(64, 64, `<path d="m18 18 28 28M46 18 18 46" stroke-width="7"/>`),
  left: svg(64, 64, `<path d="M39 14 21 32l18 18" stroke-width="7"/>`), right: svg(64, 64, `<path d="m25 14 18 18-18 18" stroke-width="7"/>`),
};

// A starburst such as on packaging: n points
export const burst = (n = 18, inner = 0.82, fill = '#ffd23e') => { const p = []; for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, r = 48 * (i % 2 ? inner : 1); p.push(`${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}`); } return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M${p.join('L')}z" fill="${fill}" stroke="${I}" stroke-width="2.5" stroke-linejoin="round"/></svg>`; };

// The gauge: red up to 28, yellow up to 55, green above. The needle is turned with --turn.
export const gauge = () => {
  const at = (v, r) => { const a = ((-130 + 260 * v) * Math.PI) / 180; return [60 + r * Math.sin(a), 60 - r * Math.cos(a)]; }, arc = (a, b, r) => { const p = at(a, r), q = at(b, r); return `M${p.map((x) => x.toFixed(1))}A${r} ${r} 0 ${b - a > 0.69 ? 1 : 0} 1 ${q.map((x) => x.toFixed(1))}`; };
  let t = ''; for (let i = 0; i <= 10; i++) { const p = at(i / 10, 46), q = at(i / 10, i % 5 ? 41 : 37); t += `M${p.map((x) => x.toFixed(1))}L${q.map((x) => x.toFixed(1))}`; }
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="57" fill="#d7dce4" stroke="${I}" stroke-width="4"/><circle cx="60" cy="60" r="49" fill="#fffef9" stroke="${I}" stroke-width="2"/>
<g fill="none" stroke-width="7"><path d="${arc(0, 0.28, 43)}" stroke="#e0262d"/><path d="${arc(0.28, 0.55, 43)}" stroke="#ffc21a"/><path d="${arc(0.55, 1, 43)}" stroke="#12a05a"/></g><path d="${t}" stroke="${I}" stroke-width="2" fill="none"/>
<text x="60" y="88" text-anchor="middle" class="gauge-word">AIR</text><g class="needle"><path d="M57.5 66 59 24h2l1.500 42z" fill="${I}"/></g><circle cx="60" cy="60" r="6" fill="#e0262d" stroke="${I}" stroke-width="2.500"/></svg>`;
};

// The foot pump you step on. The bellows close with --down from 0 to 1.
export const bellows = () => `<svg viewBox="0 0 260 170" aria-hidden="true" fill="none" stroke="${I}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<path d="M18 150h196" stroke-width="7"/><path d="M196 146c32 2 44-12 44-40s-10-52 8-74" stroke-width="9"/><path d="M196 146c32 2 44-12 44-40s-10-52 8-74" stroke="#ffd23e" stroke-width="4"/>
<path d="M28 134h172v14H28z" fill="#e0262d"/>
<g class="bag"><path d="M38 134 34 116l12-14-8-15 14-13-4-16 140-8 6 16-10 14 12 13-8 15 10 12-4 14z" fill="#ffd23e"/><path d="M34 116l160 0M38 87l146-1M48 58l140-8" stroke-width="3"/></g>
<g class="tread"><path d="M24 62 204 28l5 13L28 76z" fill="#e0262d"/><path d="m52 57 6 11M78 52l6 11M104 47l6 11M130 42l6 11M156 37l6 11" stroke="#fff" stroke-width="4"/></g></svg>`;

export const socket = () => `<svg viewBox="0 0 240 130" aria-hidden="true" fill="none" stroke="${I}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M10 28h74v74H10z" fill="#fffaf0"/><circle cx="47" cy="65" r="24" fill="#e6e9ee"/><path d="M41 56v8M53 56v8M47 72v4" stroke-width="5"/><g class="plug"><path d="M84 57h-14M84 73h-14" stroke-width="6"/><path d="M84 46h40c14 0 20 8 20 19s-6 19-20 19H84z" fill="#e0262d"/><path d="M144 65h30c26 0 26 40 60 36" stroke-width="7"/><path d="M144 65h30c26 0 26 40 60 36" stroke="#12a05a" stroke-width="3"/></g></svg>`;

// Bars from a date, for the corner of the box
export const bars = (n) => { let x = 0, d = ''; for (const c of String(n)) for (const w of [1 + (c.charCodeAt(0) % 3), 1 + ((c.charCodeAt(0) * 7) % 2)]) { d += `M${x + w / 2} 0v30`; d = d.replace(/v30$/, `v30`); x += w + 1.6; } return `<svg viewBox="0 0 ${x.toFixed(1)} 30" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="${I}" stroke-width="1.700"/></svg>`; };
