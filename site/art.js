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

// ---------------------------------------------------------------- what hangs and stands in the garage
export const lamp = () => `<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="${I}" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"><path d="M100-40v98" stroke-width="5"/><path d="M88 58h24v14H88z" fill="#cfd6df"/><path d="M84 72h32c4 14 62 18 66 48H18c4-30 62-34 66-48z" fill="#0d8a4b"/><path d="M74 90c-16 6-30 12-34 20" stroke="#8fe0b4" stroke-width="5"/><path d="M76 120a24 20 0 0 0 48 0z" fill="#fff6cf"/><path d="M12 120h176"/></svg>`;

// A coil of lights on its peg, all of them on
export const coil = () => {
  const c = ['#ff4b45', '#ffc21a', '#2fcf78', '#4aa3ff', '#ff6fc0']; let wire = '', bulbs = '';
  for (let k = 0; k < 4; k++) wire += `<ellipse cx="${75 + (k - 1.5) * 5}" cy="${112 + k * 2}" rx="${44 - k * 3}" ry="${74 - k * 5}" transform="rotate(${(k - 1.5) * 5} 75 112)"/>`;
  for (let i = 0; i < 17; i++) { const a = i * 2.39996, r = 0.78 + 0.26 * ((i * 7) % 5) / 4, x = 75 + 43 * r * Math.cos(a), y = 114 + 70 * r * Math.sin(a); bulbs += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a * 57.3 + 90).toFixed(0)})" style="--late:${((i * 0.73) % 2.6).toFixed(2)}s;color:${c[i % 5]}"><circle r="15" class="halo"/><path d="M-4 7V2C-9-4-5-14 0-17 5-14 9-4 4 2v5z" fill="currentColor" stroke-width="2.500"/></g>`; }
  return `<svg viewBox="0 0 150 210" aria-hidden="true" fill="none" stroke="${I}" stroke-linejoin="round" stroke-linecap="round"><g stroke-width="8">${wire}</g><g stroke="#1c7a4a" stroke-width="4">${wire}</g><path d="M75 26v22M66 26h18" stroke-width="7"/><path d="M75 28v18" stroke="#cfd6df" stroke-width="3"/>${bulbs}</svg>`;
};

// Where the snow shovel hangs, when it hangs there
export const missing = () => `<svg viewBox="0 0 212 210" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="#ffeccb" stroke-width="4" opacity=".9"><path d="M48 14h44c4 0 6 3 5 6l-7 14c-1 2-3 4-6 4H56c-3 0-5-2-6-4l-7-14c-1-3 1-6 5-6zM56 22h28l-3 7H59zM64 38h12v92h28c5 0 9 4 9 9v45c0 9-7 14-15 14H42c-8 0-15-5-15-14v-45c0-5 4-9 9-9h28z"/></g><g stroke="${I}"><path d="M55 48h30" stroke-width="7"/><path d="M56 48h28" stroke="#cfd6df" stroke-width="3"/><path d="M80 49 87 72" stroke-width="2.500"/><g transform="rotate(6 80 86)"><path d="M72 84 85 71h117v36H85L72 95z" fill="#fffaf0" stroke-width="3.500"/><circle cx="85" cy="89.500" r="3.500" fill="#7c5836" stroke-width="2.500"/><text x="95" y="96" class="hand">Gary has it.</text></g></g></svg>`;

// The rake
export const rake = () => { let teeth = ''; for (let i = 0; i < 9; i++) teeth += `M${50 + i * 6.25} 128 ${24 + i * 12.7} 184l-1 9`; return `<svg viewBox="0 0 150 210" aria-hidden="true" fill="none" stroke="${I}" stroke-linejoin="round" stroke-linecap="round"><path d="M75 6v118" stroke-width="14"/><path d="M75 7v116" stroke="#e3b06c" stroke-width="6"/><path d="${teeth}" stroke-width="9"/><path d="${teeth}" stroke="#2f9be0" stroke-width="3.500"/><path d="M36 160q39-9 78 0" stroke-width="9"/><path d="M36 160q39-9 78 0" stroke="#2f9be0" stroke-width="3.500"/><path d="M64 116h22l12 18H52z" fill="#e0262d" stroke-width="4"/><path d="M58 40h34" stroke-width="7"/><path d="M59 40h32" stroke="#cfd6df" stroke-width="3"/></svg>`; };

// The carton with everything a lawn needs
export const spares = () => `<svg viewBox="0 0 250 150" aria-hidden="true" fill="none" stroke="${I}" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"><path d="M44 58 58 12M66 56 82 20M88 58l2-44" stroke-width="9"/><path d="M44 58 58 12M66 56 82 20M88 58l2-44" stroke="#cfd6df" stroke-width="3.500"/><path d="M122 58c-6-30 34-42 44-18s-14 30-18 20M136 58c0-18 16-22 20-12" stroke-width="9"/><path d="M122 58c-6-30 34-42 44-18s-14 30-18 20M136 58c0-18 16-22 20-12" stroke="#ff9a2e" stroke-width="4"/><path d="M22 56 4 32l34-4 14 26M196 56l28-24 22 14-26 20" fill="#a8794a"/><path d="M22 56h176v86H22z" fill="#c99a63"/><path d="M198 56l24-10v82l-24 14z" fill="#a8794a"/><path d="M40 78h140v44H40z" fill="#fffaf0" stroke-width="3.500"/><text x="110" y="107" text-anchor="middle" class="hand">stakes, rope, tape</text></svg>`;
