// The page: signs on the lawn, the box for one promise, Gary at the fence, his clipboard, the garage.

import { airAt, stance, daysDown, DAY } from './air.js';
import { Yard } from './lawn/yard.js';
import { Plain } from './lawn/plain.js';
import { Noise } from './sound.js';
import { ART, burst, gauge, bellows, socket, bars, lamp, coil, missing, rake, spares } from './art.js';

const $ = (s, from = document) => from.querySelector(s), body = document.body, q = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)');
const sleep = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

// el('button.go', { onclick }, 'text', child …)
export function el(what, more = {}, ...inside) {
  const [tag, ...classes] = what.split('.'), e = document.createElement(tag || 'div');
  if (classes.length) e.className = classes.join(' ');
  for (const [k, v] of Object.entries(more)) if (v !== undefined && v !== null && v !== false) { if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const x of inside.flat()) if (x !== undefined && x !== null && x !== false) e.append(x);
  return e;
}

// ---------------------------------------------------------------- what we know
let lawn = null, skew = 0, yard = null, near = null, panel = null, walking = null;
const now = () => Date.now() + skew, promise = (id) => lawn.up.find((p) => p.id === id), noise = new Noise();
const zone = () => lawn?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
const days = new Map(), form = (key, o) => { const k = key + zone(); if (!days.has(k)) days.set(k, new Intl.DateTimeFormat('en-US', { timeZone: zone(), ...o })); return days.get(k); };
const date = (t) => form('d', { month: 'long', day: 'numeric' }).format(t), week = (t) => form('w', { weekday: 'long' }).format(t), number = (t) => Math.floor((t - 0) / DAY + offset(t) / DAY);
const offset = (t) => { const p = Object.fromEntries(form('o', { hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' }).formatToParts(t).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour) - Math.floor(t / 36e5) * 36e5; };
const apart = (t) => number(t) - number(now()), some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function due(p) {
  const ago = -apart(p.made); if (!p.due) return { word: 'No day named', left: ago > 0 ? `Said ${some(ago, 'day')} ago` : 'Said today', late: false, tag: null };
  const n = apart(p.due);
  return { word: n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? week(p.due) : date(p.due), left: n > 1 ? `${n} days left` : n < 0 ? `${some(-n, 'day')} late` : n === 0 ? 'by tonight' : '1 day left', late: n < 0, tag: n < 0 ? `${some(-n, 'day')} late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : null };
}

async function api(path, data) {
  const r = await fetch(`api/${path}`, data === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', 'x-lawn': '1' }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({ error: 'A stake came loose. Try again.' }));
  if (!r.ok || j.error) throw new Error(j.error ?? 'A stake came loose. Try again.');
  if (j.lawn) take(j.lawn);
  return j;
}
function take(l) { const old = lawn; lawn = { ...(old ?? {}), ...l }; skew = l.now - Date.now(); }

// Focus follows the panels. Its frame is only drawn for people who use the keyboard.
addEventListener('pointerdown', () => body.classList.add('by-hand'), true); addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey && !e.altKey) body.classList.remove('by-hand'); }, true);

// ---------------------------------------------------------------- Gary
const FACES = ['plain', 'brow', 'squint', 'side', 'sip', 'kind', 'shut', 'gone'];
const gary = {
  face: 'plain', timer: 0,
  async build() { const box = $('#face'); for (const f of FACES) box.append(el('img', { src: `gary/${f}.webp`, alt: '', draggable: 'false', class: f === 'plain' ? 'on' : null, 'data-face': f })); this.blink(); },
  look(f) { this.face = f; for (const i of $('#face').children) i.classList.toggle('on', i.dataset.face === f); },
  blink() { setTimeout(() => { if (['plain', 'brow', 'squint'].includes(this.face)) { const f = this.face; this.look('shut'); setTimeout(() => this.face === 'shut' && this.look(f), 130); } this.blink(); }, 2600 + Math.random() * 3800); },
  // Says a line and keeps it up as long as it takes to read
  say(text, { face = 'plain', care = false, stay } = {}) {
    clearTimeout(this.timer); const p = $('#says'); if (!text) { p.classList.remove('on'); return; }
    p.classList.remove('on'); $('#gary').classList.remove('away'); if (!walking) this.look(face);
    setTimeout(() => { p.textContent = text; p.classList.toggle('care', care); p.classList.add('on'); if (!care) noise.mumble(text); }, 140);
    if (stay !== Infinity) this.timer = setTimeout(() => { p.classList.remove('on'); if (!walking) this.look(Math.random() < 0.4 ? 'sip' : 'plain'); }, 1000 * (stay ?? 2.6 + text.length * 0.075));
  },
};

// ---------------------------------------------------------------- signs
const signs = new Map();
function hang() {
  const list = $('#signs'), have = new Set();
  for (const p of lawn.up) {
    have.add(p.id); let s = signs.get(p.id); const d = due(p), tag = d.tag;
    if (!s) {
      const b = el('button.sign', { style: `--tilt:${((parseInt(p.id, 36) || p.id.charCodeAt(0)) % 5) - 2}deg`, onclick: () => open(p.id), onfocus: () => { if (!near && !walking && b.matches(':focus-visible')) stroll(yard.stands.get(p.id)?.at[0] ?? 0); } }, el('b', {}, p.who), el('span'), el('i'));
      s = { li: el('li', {}, b), b }; signs.set(p.id, s); list.append(s.li);
    }
    $('b', s.b).textContent = p.who; s.b.style.setProperty('--big', p.who.length > 14 ? '17px' : p.who.length > 9 ? '19px' : '23px'); $('span', s.b).textContent = p.what ?? ''; $('span', s.b).hidden = !p.what;
    $('i', s.b).textContent = tag ?? ''; $('i', s.b).hidden = !tag; s.w = s.h = undefined;
    s.b.setAttribute('aria-label', `${p.who}: ${p.what ?? ''}. ${d.word}, ${d.left}. ${stance(airAt(p, now()))}.`);
  }
  for (const [id, s] of signs) if (!have.has(id)) { s.li.remove(); signs.delete(id); }
  $('#to-garage').innerHTML = ART.garage; $('#to-garage').setAttribute('aria-label', `The garage: ${some(lawn.garage.length, 'promise')} kept`); if (lawn.garage.length) $('#to-garage').append(el('b', {}, String(lawn.garage.length)));
}
function place() {
  const hung = [];
  for (const [id, s] of [...signs].sort((a, b) => (yard?.stands.get(b[0])?.at[1] ?? 0) - (yard?.stands.get(a[0])?.at[1] ?? 0))) {
    const f = yard?.stands.get(id); if (!f) { s.li.style.opacity = 0; continue; }
    const c = yard.scene.spot([f.at[0] + 0.05, 0, f.at[1] + (f.at[1] > 0 ? 0.92 : 0.72) + 0.3 * Math.max(0, 1 - 2.5 * f.air)]), k = Math.max(0.74, Math.min(1.1, c.metre / (small.matches ? 78 : 150)));
    // A sign that would hide behind another one gets longer stakes
    const w = (s.w ??= s.b.offsetWidth) * k / 2, h = (s.h ??= s.b.offsetHeight) * k; let up = 0;
    for (const o of hung) if (Math.abs(o.x - c.x) < w + o.w - 6 && c.y - up > o.y - o.up - 14 && c.y - up - 8 < o.y - o.up + o.h) up = c.y - (o.y - o.up - h - 8);
    up = Math.max(0, Math.min(up, 96)); s.up = s.up === undefined ? up : s.up + (up - s.up) * 0.16; hung.push({ x: c.x, y: c.y, up, w, h });
    s.li.style.opacity = f.figure && lit ? 1 : 0; s.li.style.zIndex = Math.round(100 + f.at[1] * 10); s.b.style.setProperty('--stake', `${(20 + s.up / k).toFixed(0)}px`); s.li.style.transform = `translate3d(${c.x.toFixed(1)}px,${(c.y - s.up).toFixed(1)}px,0) scale(${k.toFixed(3)})`;
  }
}

// ---------------------------------------------------------------- the lawn
let lit = false, steer = 0;
const reach = () => { const xs = [...yard.stands.values()].map((s) => s.at[0]); const half = yard.aspect > 1 ? Math.max(0, 5.2 * Math.min(1.6, yard.aspect) / 1.6 - 1.2) : 0.9; return [Math.min(0, Math.min(...xs, 0) + half), Math.max(0, Math.max(...xs, 0) - half)]; };
function stroll(x) { const [a, b] = reach(); steer = Math.max(a, Math.min(b, x)); if (!near) yard.overview(steer); }
const dust = (p) => Math.min(1, daysDown(p, now()) / 5);

async function bring(p, at0 = null) {
  const s = await yard.add(p.id, p.design, { air: 0, dust: dust(p) }); if (!s) return;
  s.lamp = lit ? 1 : 0; if (lit) yard.air(p.id, at0 ?? airAt(p, now()));
}
const held = new Set();   // figures somebody is pumping or pulling the plug on: the clock leaves them alone
function breathe() { if (!lit) return; for (const p of lawn.up) if (!held.has(p.id)) { const s = yard.stands.get(p.id), a = airAt(p, now()); if (s && Math.abs(s.want - a) > 0.004) yard.air(p.id, a, 0.3); if (s) s.dust = dust(p); } }

async function lightsOn() {
  noise.click(); yard.lights([0.22, 0, 0, 0, 1]); body.classList.remove('dark');
  await sleep(calm.matches ? 0.1 : 0.55);
  lit = true; noise.blowers(lawn.up.length);
  for (const [t, l] of [[0, [0.35, 0, 0, 0, 1]], [0.12, [0.5, 0.5, 0, 0, 1]], [0.2, [0.62, 0.5, 0.6, 0, 1]], [0.3, [0.62, 0.7, 0.7, 0.9, 1]], [0.08, [0.62, 0.7, 0.7, 0.15, 1]], [0.1, [0.62, 0.7, 0.7, 0.95, 1]]]) { await sleep(calm.matches ? 0 : t); yard.lights(l); }
  let i = 0;
  for (const p of lawn.up) { const s = yard.stands.get(p.id); if (!s) continue; s.lamp = 1; yard.air(p.id, airAt(p, now()), 0.34); if (!calm.matches) await sleep(0.1 + 0.05 * (i++ % 3)); }
}
// The light chains run while somebody looks
function chase(t) { if (!lit || calm.matches) return; const a = 0.5 + 0.5 * Math.sin(t * 2.4), h = yard.scene.house.power; h[1] = 0.42 + 0.42 * (a > 0.5 ? 1 : 0.25); h[2] = 0.42 + 0.42 * (a > 0.5 ? 0.25 : 1); }

// ---------------------------------------------------------------- the box
const room = () => (small.matches ? [0, 0.12, 0.78, 0.45] : innerHeight < 560 ? [0.46, 0.02, 0.86, 1] : [Math.min(0.5, 480 / innerWidth), 0.06, 1 - Math.min(0.24, 260 / innerWidth), 0.98]);
// On a phone Gary looks over the edge of whatever is open
new ResizeObserver((l) => { for (const e of l) if (!e.target.hidden && e.target.offsetHeight) body.style.setProperty('--sheet', `${e.target.offsetHeight}px`); }).observe($('#box'));
new ResizeObserver((l) => { for (const e of l) if (!e.target.hidden && e.target.offsetHeight) body.style.setProperty('--sheet', `${e.target.offsetHeight}px`); }).observe($('#board'));
function show(which) { if (which !== 'garage' && yard.away) { yard.away = false; yard.size(innerWidth, innerHeight); yard.tick(0.001); } for (const k of ['box', 'board', 'garage']) $(`#${k}`).hidden = k !== which; panel = which; body.classList.toggle('near', which === 'box'); body.classList.toggle('walking', which === 'board'); }

function open(id, { quiet = false } = {}) {
  const p = promise(id); if (!p || !yard.stands.get(id)) return;
  near = id; show('box'); carton(p); yard.frame(room()); yard.closeup(id);
  if (!quiet && p.line) gary.say(p.line, { face: airAt(p, now()) < 0.3 ? 'squint' : 'plain', stay: 9 });
  $('#box h2')?.focus({ preventScroll: true });
}
function shut() { const was = near; near = null; show(null); yard.overview(steer); gary.say(''); if (was) signs.get(was)?.b.focus({ preventScroll: true }); }

const closer = (f, label = 'Close') => el('button.shut', { html: ART.close, 'aria-label': label, onclick: f });
const size = (s) => `--big:${s.length <= 5 ? 74 : s.length <= 9 ? 60 : s.length <= 13 ? 46 : 36}px`;
function lid(p) { return el('div.lid', {}, el('div.star', { html: burst() }, el('span', {}, '7 FT.', el('br'), 'TALL')), el('h2', { tabindex: '-1', style: size(p.who) }, p.who), el('p', {}, `Promised ${date(p.made)}`)); }

function carton(p, inside) {
  const b = $('#box'), box = el(`div.carton.has-shut${inside ? '.slim' : ''}`, {}, lid(p), closer(shut), el('div.inside', {}, inside ?? front(p)));
  b.replaceChildren(box); const g = $('.gauge', b); if (g) requestAnimationFrame(() => requestAnimationFrame(() => g.style.setProperty('--air', airAt(p, now()).toFixed(3))));
}
const needle = (v) => $('#box .gauge')?.style.setProperty('--air', Math.max(0, Math.min(1, v)).toFixed(3));

const DID = { none: 'Nothing', wind: 'Wind', small: 'Small', big: 'Big', done: 'Kept' };
function front(p) {
  const d = due(p), air = airAt(p, now()), row = (icon, name, note, f) => el('button', { onclick: f }, el('span', { html: ART[icon] }), el('span', {}, name, el('small', {}, note)));
  return [
    el('p.what', {}, p.what),
    el('div.facts', {}, el('div.gauge', { html: gauge(), role: 'img', 'aria-label': `Air: ${Math.round(air * 100)} percent` }), el('dl', {}, el('div', {}, el('dt', {}, 'Due'), el('dd', { class: d.late ? 'late' : null }, d.word, el('br'), d.left)), el('div', {}, el('dt', {}, 'Right now'), el('dd', {}, stance(air).replace(/^./, (c) => c.toUpperCase()))))),
    p.from?.quote && el('div.quote', {}, el('b', {}, `From your letter to ${p.from.to}`), `“${p.from.quote}”`),
    el('div.do', {}, row('pump', 'I did something', 'Tell Gary. He says what it’s worth.', () => ask(p)), row('letter', p.letter?.about === 'next' ? 'Gary’s letter is ready' : 'Write to them', p.letter?.about === 'next' ? 'Read it, change it, send it. Or don’t.' : 'Gary drafts it. You send it.', () => letter(p, 'next')), row('plug', 'Let them down gently', 'Say so in two sentences, then pull the plug.', () => gently(p))),
    p.story?.some((s) => s.what !== 'promised') && el('ol.past', {}, p.story.filter((s) => s.what === 'did' || s.what === 'sent').slice(-4).reverse().map((s) => el('li', {}, el('time', {}, `${date(s.t)}${s.weight ? `, ${DID[s.weight]}` : ''}`), s.what === 'sent' ? `Sent: ${s.subject}` : `“${s.said}”`))),
    el('div.foot', {}, el('span', { html: bars(new Date(p.made).toISOString().slice(2, 10).replaceAll('-', '')) }), el('button', { onclick: () => fix(p) }, 'Something’s wrong here')),
  ];
}
const back = (p) => el('button.plain', { type: 'button', onclick: () => carton(promise(p.id) ?? p) }, 'Back');
const busy = async (b, word, f) => { const old = b.textContent; b.disabled = true; b.textContent = word; try { return await f(); } catch (e) { gary.say(e.message, { face: 'brow' }); } finally { b.disabled = false; b.textContent = old; } };

// What did you do? Gary weighs it, you pump it.
function ask(p) {
  const text = el('textarea', { id: 'did', rows: 3, maxlength: 400, placeholder: p.who === 'Dad' ? 'Bought the roller. Seven dollars.' : 'One thing you really did. Small counts.' }), go = el('button.go', {}, 'Tell Gary');
  const f = el('form.ask', { onsubmit: async (e) => {
    e.preventDefault(); if (!text.value.trim()) { gary.say('Say something first.', { face: 'brow' }); return; }
    await busy(go, 'He’s thinking…', async () => {
      gary.look('side'); held.add(p.id);
      try { const r = await api('did', { id: p.id, said: text.value.trim() }); weighed(p, r); } catch (x) { held.delete(p.id); throw x; }
    });
  } }, el('label', { for: 'did' }, `What did you do for ${p.who}?`), text, el('p', {}, 'Buying the ink counts. Thinking about it doesn’t.'), el('div.row', {}, go, back(p)));
  text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
  carton(p, f); text.focus();
}

function weighed(p, r) {
  if (r.care) { held.delete(p.id); carton(p, el('div.ask', {}, el('p', {}, r.care), el('div.row', {}, back(p)))); gary.say('I’m right here.', { face: 'kind', care: true, stay: 12 }); return; }
  gary.say(r.line, { face: { none: 'squint', wind: 'squint', small: 'plain', big: 'brow', done: 'kind' }[r.weight], stay: 8 });
  const n = r.strokes;
  if (!n) { held.delete(p.id); noise.pfft(); yard.poke(p.id, [0, 1.3, 0.4], [0.1, 0, -1], 0.5); carton(promise(p.id) ?? p, [el('div.verdict', {}, el('b', {}, DID[r.weight]), el('span', {}, 'No strokes.')), el('div.row', {}, el('button.go', { onclick: () => ask(promise(p.id)) }, 'I did something else'), back(p))]); return; }
  let k = 0, dots; const goal = r.kept ? 1 : r.air, pump = el('button.step', { html: bellows(), 'aria-label': `Step on the pump, ${some(n, 'stroke')}` });
  const press = () => {
    if (k >= n) return; k++; pump.style.setProperty('--down', 1); noise.pump(k / n); setTimeout(() => pump.style.setProperty('--down', 0), 190);
    const a = r.before + (goal - r.before) * (k / n); yard.air(p.id, a, 1.1); yard.poke(p.id, [0, 0.5, 0.2], [0, 1, 0], 0.35); needle(a); dots.children[k - 1].classList.add('on');
    if (k === n) setTimeout(() => (r.kept ? pack(p) : (held.delete(p.id), carton(promise(p.id), undefined), hang())), r.kept ? 900 : 1300);
  };
  pump.addEventListener('click', press);
  carton(p, [el('div.facts', {}, el('div.gauge', { html: gauge() }), el('div.verdict', {}, el('b', {}, DID[r.weight]))), el('p', { style: 'margin-top:8px;font-weight:700' }, `Worth ${some(n, 'stroke')}. Step on it.`), pump, (dots = el('div.dots', {}, Array.from({ length: n }, () => el('i'))))]);
  requestAnimationFrame(() => needle(r.before)); pump.focus();
}

// Kept: it stands tall once more, then back in the box
async function pack(p) {
  noise.cheer(); await sleep(calm.matches ? 0.2 : 1.5); yard.air(p.id, 0, 0.55); noise.sigh(1.6);
  await sleep(calm.matches ? 0.3 : 2.6); yard.remove(p.id); held.delete(p.id); hang(); shut(); noise.thump();
  const g = $('#to-garage'); g.animate([{ transform: 'none' }, { transform: 'scale(1.35) rotate(-9deg)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.3,1.6,.5,1)' });
}

// A letter: next or down
async function letter(p, about, notes = '') {
  const known = p.letter && p.letter.about === about && !notes && about === 'next' ? p.letter : null;
  carton(p, el('div.ask', {}, el('label', {}, 'He’s writing…'), el('p', {}, 'Gary types with one finger.'))); gary.look('side');
  let r = known; try { if (!known) { r = await api('letter', { id: p.id, about, notes }); gary.say(r.line, { stay: 7 }); } } catch (e) { gary.say(e.message, { face: 'brow' }); carton(p); return; }
  const subject = el('input', { id: 'subject', value: r.subject, 'aria-label': 'Subject', maxlength: 100 }), text = el('textarea', { 'aria-label': 'The letter', maxlength: 3000 }); text.value = r.body;
  // On your own lawn Gary goes on Bcc, so he sees that the letter has left
  const gary_ = lawn.mail?.address, mail = () => `mailto:?${gary_ ? `bcc=${encodeURIComponent(gary_)}&` : ''}subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(text.value)}`;
  const copy = (look) => el(`button.${look}`, { type: 'button', onclick: async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(text.value); } catch { text.select(); document.execCommand?.('copy'); } b.textContent = 'Copied'; } }, 'Copy it');
  const inMail = (look) => el(`a.${look}`, { href: '#', onclick: (e) => { e.currentTarget.href = mail(); } }, 'Open in my mail');
  const sent = async () => { if (about === 'down') { plug(p); return; } try { const w = await api('did', { id: p.id, said: `Wrote to them: ${subject.value}` }); held.add(p.id); weighed(p, w.strokes ? w : { ...w, weight: 'small', strokes: 2 }); } catch (e) { gary.say(e.message, { face: 'brow' }); } };
  carton(p, el('div', {}, el('div.paper', {}, subject, text), el('p', { style: 'margin-top:10px;font-size:15.500px' }, gary_ ? 'Nothing is sent from here. Open it in your mail: Gary is on Bcc, so he sees that it left.' : 'Nothing is sent from here. Copy it, or open it in your mail.'),
    el('div.row', {}, gary_ ? [inMail('go'), copy('plain')] : [copy('go'), inMail('plain')]),
    el('div.row', {}, el('button.go', { type: 'button', onclick: sent }, about === 'down' ? 'I’ve told them' : 'I sent it'), back(p))));
  // The page is as long as the letter, as far as there is room
  if (!small.matches) { text.style.height = '0'; text.style.height = `${Math.floor(Math.max(150, Math.min(text.scrollHeight, innerHeight - 470)) / 30) * 30}px`; }
}

function gently(p) {
  const text = el('textarea', { id: 'why', rows: 3, maxlength: 300, placeholder: 'My back is out. My cousin Luis has a truck.' });
  carton(p, el('form.ask', { onsubmit: (e) => { e.preventDefault(); letter(p, 'down', text.value.trim()); } }, el('label', { for: 'why' }, `Tell ${p.who} it won’t happen`), text, el('p', {}, 'The true reason, and what they can do instead. Leave it empty if there’s none. Gary keeps it to a few sentences.'), el('div.row', {}, el('button.go', {}, 'Write it'), back(p)))); text.focus();
}

function plug(p) {
  const b = el('button.pull', { html: socket(), 'aria-label': 'Pull the plug', onclick: async () => {
    if (b.classList.contains('out')) return; b.classList.add('out'); held.add(p.id); noise.unplug(); yard.air(p.id, 0, 0.1); const s = yard.stands.get(p.id); if (s) s.lamp = 0.12; noise.sigh(6);
    let r; try { r = await api('down', { id: p.id }); } catch (e) { gary.say(e.message); return; }
    await sleep(calm.matches ? 0.5 : 2.2); gary.say(r.line, { face: 'kind', stay: 9 }); await sleep(calm.matches ? 0.5 : 7.5); yard.remove(p.id); held.delete(p.id); hang(); if (near === p.id) shut();
  } });
  carton(p, [el('p.what', {}, 'You’ve told them.'), el('p', { style: 'margin:8px 0 4px' }, `${p.who} can come down now.`), b, el('div.row', {}, el('span', {}, 'Pull the plug.'))]); b.focus();
}

function fix(p) {
  const what = el('input', { id: 'what', value: p.what, maxlength: 90 }), day = el('input', { id: 'day', type: 'date', value: p.due ? new Intl.DateTimeFormat('en-CA', { timeZone: zone() }).format(p.due) : '' });
  carton(p, el('form.ask', { onsubmit: async (e) => { e.preventDefault(); try { await api('change', { id: p.id, what: what.value, day: day.value }); hang(); carton(promise(p.id)); } catch (x) { gary.say(x.message, { face: 'brow' }); } } },
    el('label', { for: 'what' }, 'What you promised'), what, el('label', { for: 'day', style: 'margin-top:16px' }, 'The day'), day, el('p', {}, 'Leave the day empty if you never named one.'), el('div.row', {}, el('button.go', {}, 'Change it'), back(p)),
    el('div.row', {}, el('button.plain', { type: 'button', onclick: async () => { await api('gone', { id: p.id }); yard.remove(p.id); hang(); shut(); gary.say('Never saw them.', { face: 'brow' }); } }, 'I never promised that. Take it away.'))));
}

// ---------------------------------------------------------------- the line at the bottom
async function told(e) {
  e.preventDefault(); const i = $('#promise'), b = $('#told button'), text = i.value.trim(); if (!text) { i.value = i.placeholder; i.select(); return; }
  $('#told').classList.add('busy'); b.disabled = true; b.textContent = 'Sewing…'; noise.sew(); gary.look('side');
  try {
    const r = await api('promise', { text: /^(i |promised|told|my |call |write )/i.test(text) ? text : `I told ${text}` });
    if (r.care) gary.say(r.care, { face: 'kind', care: true, stay: 30 }); else if (r.unclear) gary.say(r.unclear, { face: 'brow', stay: 8 });
    else { i.value = ''; i.blur(); const p = promise(r.id); hang(); near = p.id; await bring(p, 0); yard.frame(room()); yard.closeup(p.id); show('box'); carton(p); await sleep(0.7); noise.blowers(lawn.up.length); yard.air(p.id, airAt(p, now()), 0.3); await sleep(1.6); gary.say(r.line, { face: 'brow', stay: 8 }); }
  } catch (x) { gary.say(x.message, { face: 'brow' }); } finally { $('#told').classList.remove('busy'); b.disabled = false; b.textContent = 'Put them up'; }
}

// ---------------------------------------------------------------- the clipboard, and the walk
const clock = (t) => form('c', { hour: 'numeric', minute: '2-digit' }).format(t);
function entry(s) {
  const say = (x) => x && document.createTextNode(x), look = (id) => promise(id) && el('button', { onclick: () => open(id) }, 'Go and see');
  if (s.do === 'read') return el('li.read', {}, s.to === 'Gary' ? 'Read what you wrote to him.' : `Read your letter to ${s.to}.`);
  if (s.do === 'hung') return el('li', {}, el('b', {}, `New on the lawn: ${s.who}`), el('em', {}, `“${s.quote}”`), say(s.line));
  if (s.do === 'air') return el('li', {}, el('b', {}, s.weight === 'done' ? `Back in the box: ${s.who}` : `More air: ${s.who}`), el('em', {}, `“${s.quote}”`), say(s.line));
  if (s.do === 'passed') return el('li', {}, el('b', {}, `Left alone: ${s.to}`), el('em', {}, `“${s.quote}”`), say(s.line));
  if (s.do === 'said') return el('li', {}, el('b', {}, s.who), say(s.line));
  if (s.do === 'wrote') return el('li', {}, el('b', {}, `A letter for ${s.who}`), 'Wrote it for you. Didn’t send it. ', look(s.id));
  if (s.do === 'home') return el('li', {}, say(s.line));
}
// On your own lawn: Gary's address, and the one he takes letters from
function mailbox(m) {
  if (!m.address) return el('div.post', {}, el('h3', {}, 'Gary has no mailbox yet'), el('p', {}, 'With one, you put him on Bcc when you promise somebody something, and he reads it the next morning.'), m.setup && el('a.plain', { href: m.setup, target: '_blank', rel: 'noopener' }, 'Give him one'));
  const from = el('input', { id: 'from', type: 'email', value: m.from, required: true, maxlength: 200, autocomplete: 'email', placeholder: 'you@example.com' }), save = el('button.go', {}, 'Save');
  const copy = el('button.plain', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(m.address); copy.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('#gary-at')); } } }, 'Copy');
  return el('div.post', {}, el('h3', {}, 'Gary’s mailbox'), el('div.row', {}, el('b', { id: 'gary-at' }, m.address), copy), el('p', {}, 'Put him on Bcc when you promise somebody something, or write to him yourself.'),
    el('form', { onsubmit: (e) => { e.preventDefault(); busy(save, 'Saving…', async () => { await api('from', { address: from.value }); m.from = from.value.trim(); gary.say('Right. I open what comes from you and leave the rest shut.', { stay: 6 }); }); } }, el('label', { for: 'from' }, 'He only opens letters from'), el('div.row', {}, from, save)));
}
function clipboard(steps, head) {
  const list = el('ol', {}, steps.map(entry)), sheet = el('div.sheet', {}, el('h2', {}, head ?? 'What Gary did'), lawn.as === 'visitor' && el('p', {}, 'Sam’s letters are made up. Gary reads them for real.'), list, !walking && lawn.as === 'owner' && lawn.mail && mailbox(lawn.mail));
  const go = el('button.go', { onclick: walk }, steps.length ? 'Walk it again' : 'Do your rounds, Gary');
  $('#board').replaceChildren(el('div.clip', {}, sheet, closer(() => { walking?.stop(); show(null); yard.overview(steer); }), el('div.row', {}, go)));
  return { list, sheet, go };
}
function board() {
  if (walking) return; near = null; const w = lawn.walk; show('board'); yard.overview(steer);
  const { list } = clipboard(w?.steps ?? [], w ? `${week(w.t)}, ${clock(w.t)}` : undefined);
  if (!w) list.replaceWith(el('p', { style: 'margin-top:12px' }, 'Every morning he reads the letters you’ve shown him, looks for promises, and walks along the lawn. He can’t send anything. He can only put people up, pump, and talk.'));
}

async function walk() {
  if (walking) return; body.classList.add('out'); const { list, sheet, go } = clipboard([], `${week(now())}, ${clock(now())}`); go.disabled = true; go.textContent = 'He’s out there'; show('board'); near = null; gary.say(''); gary.look('gone');
  let over = false, done = false, wake = () => {}; const queue = [];
  walking = { stop() { over = true; wake(); } };
  const pause = (s) => Promise.race([sleep(over ? 0 : calm.matches ? Math.min(s, 1.2) : s), new Promise((ok) => (wake = ok))]);
  // Once the clipboard is closed he finishes his rounds without a word
  const say = (...a) => over || gary.say(...a), make = (what, ...a) => over || noise[what](...a);
  const from = small.matches ? [0, 0.06, 1, 0.56] : room();
  const reading = (async () => {
    const r = await fetch('api/walk', { method: 'POST', headers: { 'content-type': 'application/json', 'x-lawn': '1' }, body: '{}' });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'A stake came loose. Try again.');
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
    for (;;) { const { value, done: end } = await reader.read(); rest += value ?? ''; const l = rest.split('\n'); rest = l.pop(); for (const x of l) if (x) queue.push(JSON.parse(x)); if (end) break; }
  })().catch((e) => { gary.look('brow'); gary.say(e.message, { face: 'brow' }); }).finally(() => { done = true; });
  try {
    while (!done || queue.length) {
      const s = queue.shift(); if (!s) { await sleep(0.08); continue; }
      if (s.do === 'end') continue;
      const li = entry(s); if (li) { list.append(li); sheet.scrollTo({ top: 1e6, behavior: calm.matches ? 'auto' : 'smooth' }); }
      if (s.p) { const i = lawn.up.findIndex((x) => x.id === s.p.id); if (s.p.state === 'up') { if (i < 0) lawn.up.push(s.p); else lawn.up[i] = s.p; } else if (i >= 0) { lawn.up.splice(i, 1); if (s.p.state === 'kept') lawn.garage.unshift(s.p); } }
      if (over) continue;
      if (s.do === 'read') { make('paper'); await pause(0.85); continue; }
      const f = s.id && yard.stands.get(s.id); yard.frame(from);
      if (s.do === 'hung') { await bring(s.p, 0); yard.closeup(s.id); near = null; hang(); await pause(0.8); yard.air(s.id, 1, 0.34); make('blowers', lawn.up.length); await pause(1.2); say(s.line, { stay: 5 }); await pause(3.6); }
      else if (s.do === 'air' && f) { yard.closeup(s.id); f.mark = 1; await pause(1.1); say(s.line, { stay: 5 }); if (s.weight === 'done') { yard.air(s.id, 1, 0.8); make('cheer'); await pause(2.4); yard.air(s.id, 0, 0.6); make('sigh', 1.5); await pause(2.2); yard.remove(s.id); make('thump'); hang(); } else { for (let k = 0; k < 2; k++) { make('pump', (k + 1) / 2); yard.poke(s.id, [0, 0.5, 0.2], [0, 1, 0], 0.4); await pause(0.45); } yard.air(s.id, airAt(s.p, now()), 0.5); await pause(3); } if (f) f.mark = 0; }
      else if ((s.do === 'said' || s.do === 'wrote') && f) { yard.closeup(s.id); f.mark = 1; await pause(0.9); if (s.line) say(s.line, { stay: 4.5 }); else make('paper'); await pause(s.line ? 3.4 : 1.6); f.mark = 0; }
      else if (s.do === 'passed') { yard.overview(steer); await pause(0.7); say(s.line, { stay: 4 }); await pause(3.4); }
      else if (s.do === 'home') { yard.overview(steer); await pause(0.6); gary.look('sip'); walking && (walking.home = true); const w = walking; walking = null; say(s.line, { face: 'plain', stay: 9 }); walking = w; }
    }
    await reading; take(await api('lawn')); breathe();
  } finally { walking = null; body.classList.remove('out'); hang(); gary.look('plain'); go.disabled = false; go.textContent = 'Walk it again'; for (const s of yard.stands.values()) s.mark = 0; for (const p of lawn.up) if (!yard.stands.has(p.id)) bring(p); for (const id of [...yard.stands.keys()]) if (!promise(id)) yard.remove(id); hang(); if (over) { show(null); yard.overview(steer); } }
}

// ---------------------------------------------------------------- the garage, the small print
const photos = new Map();   // what is printed on the boxes, by promise
function packed(p, i, told) {
  const word = told ? 'Told them' : 'Kept', did = p.story.filter((s) => s.said || s.what === 'let down').slice(-3), picture = photos.get(p.id) ?? el('canvas', { width: 432, height: 324 });
  const b = el(`button.kept${told ? '.told' : ''}`, { style: `--tilt:${[-1, 0.7, 0, 1.1, -0.5][i % 5]}deg`, 'aria-expanded': 'false', onclick: () => turn(b) },
    el('span.side', {}, el('b', {}, p.who), el('span.picture', {}, picture, el('i', { html: burst(14, 0.84, told ? '#cfd6ea' : '#ffd23e') }, el('span', {}, told ? 'Told' : 'Kept'))), el('em', {}, p.what), el('small', {}, `${word} ${date(p.over)}`)),
    el('span.side.back', {}, el('b', {}, 'How it went'), did.map((s) => el('span.did', {}, el('time', {}, date(s.t)), s.said, s.line && el('q', {}, s.line))), el('span.code', { html: bars(p.over) })));
  return el('li', {}, b, p.box && el('a.edge', { href: p.box, target: '_blank', rel: 'noopener' }, 'The box in Box'));
}
async function turn(b) {
  const around = !b.classList.contains('around'), still = calm.matches; noise.paper();
  if (!still) await b.animate([{ scale: '1 1', translate: '0 0' }, { scale: '.04 1.02', translate: '0 -14px' }], { duration: 150, easing: 'ease-in' }).finished;
  b.classList.toggle('around', around); b.setAttribute('aria-expanded', around);
  if (!still) b.animate([{ scale: '.04 1.02', translate: '0 -14px' }, { scale: '1.03 .99', translate: '0 -4px', offset: 0.7 }, { scale: '1 1', translate: '0 0' }], { duration: 280, easing: 'ease-out' }).finished.then(noise.thump.bind(noise));
}
// The pictures are taken behind the shut door, one after the other. The next few figures are being sewn meanwhile
async function print(boxes) {
  if (!yard.pose) return;
  const todo = boxes.filter(([p]) => !photos.has(p.id)), sewn = [], sew = (i) => (sewn[i] ??= todo[i] && yard.pose(todo[i][0].design, todo[i][2] ? 0 : 1)), ahead = Math.max(1, yard.crew.length);
  if (!todo.length) return;
  for (let i = 0; i < ahead; i++) sew(i);
  await sleep(calm.matches ? 0.05 : 0.55); if (panel !== 'garage') return; yard.away = true;
  for (const [i, [p, b]] of todo.entries()) { sew(i + ahead); const pose = await sew(i), c = $('canvas', b); if (panel !== 'garage' || !c.isConnected || !yard.photo(pose, c, [0.18, -0.16, 0.1, -0.22, 0.14][i % 5])) return; photos.set(p.id, c); c.className = 'taken'; await sleep(0.03); }
}
function garage() {
  const g = $('#garage'), kept = lawn.garage.map((p, i) => [p, packed(p, i)]), down = lawn.down.map((p, i) => [p, packed(p, i, true), true]);
  g.replaceChildren(el('div.lamp', { html: lamp() }), el('h2', { tabindex: '-1' }, 'The garage'), el('p', {}, kept.length ? `${some(kept.length, 'promise')} kept, and back in the box. Turn one around to read how it went.` : 'Empty. A promise you keep goes back in its box, and the box goes here.'), closer(() => { show(near ? 'box' : null); noise.roll(); $('#to-garage').focus(); }),
    el('ul.shelf', {}, kept.map((k) => k[1]), el('li.wall', { 'aria-hidden': 'true' }, el('div', {}, [missing, coil, rake].map((d) => el('div', { html: d() }))))), down.length ? el('h3', {}, 'Let down, and told so') : '', down.length ? el('ul.shelf', {}, down.map((d) => d[1])) : '',
    el('div.floor', { 'aria-hidden': 'true' }, el('div', { html: spares() }), el('div', { html: bellows() })));
  g.scrollTop = 0; show('garage'); noise.roll(); $('h2', g).focus(); print([...kept, ...down]).catch((e) => console.warn(e.message));
}
function about() {
  const d = $('#about'); d.replaceChildren(el('h2', {}, 'How this works'), el('p', {}, 'Everybody you promised something stands on your front lawn. A promise with a day loses air until that day, then falls on its face. A promise without a day loses half its air every week. Only what you really do puts air back.'),
    el('h3', {}, 'Gary'), el('p', {}, 'Gary is a program with a language model. He runs on a Sprite, a small computer at Fly.io that sleeps while nobody looks at the lawn. He hears what you promised, weighs what you did and drafts letters. He has a mailbox too: put him on Bcc when you promise somebody something, and he reads it the next morning.'),
    el('h3', {}, 'What he can’t do'), el('ul', {}, el('li', {}, 'Send anything. Letters leave from your own mail, by your own hand.'), el('li', {}, 'Make things up. Whoever he puts on the lawn needs a sentence from your letter, word for word, and the server checks it.'), el('li', {}, 'Lose your keys. He has none: mail and model are reached through Fly.io’s gateway, which keeps the keys outside his machine.')),
    lawn?.as === 'visitor' && el('p', {}, 'This lawn is a sample and yours alone. Sam, the people and the letters are made up. It is forgotten within a day.'), el('p', {}, 'The figures are cloth and air, moved by your own computer, stitch by stitch.'), el('div.row', {}, el('button.go', { onclick: () => d.close() }, 'All right')));
  d.showModal();
}

// ---------------------------------------------------------------- hands on the lawn
function hands(canvas) {
  let down = null, moved = 0, from = 0, speed = 0;
  const POKE = ['Hands off the merchandise.', 'They bruise.', 'Everybody does that once.', 'That’s nylon you’re hurting.', 'Go ahead. See if that fixes it.'];
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; moved = 0; from = steer; speed = 0; canvas.setPointerCapture(e.pointerId); noise.wake(); });
  canvas.addEventListener('pointermove', (e) => {
    yard.lookAside = small.matches ? [0, 0] : [(e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2];
    if (!down) { if (e.pointerType === 'mouse') canvas.classList.toggle('over', !!yard.who(e.clientX, e.clientY)); return; }
    const dx = e.clientX - down[0]; moved = Math.max(moved, Math.abs(dx)); speed = e.movementX ?? 0;
    if (!near && !walking && moved > 6) stroll(from - dx / yard.scene.spot([0, 0, 0]).metre);
  });
  canvas.addEventListener('pointerup', (e) => {
    const start = down; down = null; if (!start) return; const dx = e.clientX - start[0];
    if (moved > 40 && near) { step(dx < 0 ? 1 : -1); return; } if (moved > 8) { if (!near) stroll(steer - (speed * 6) / yard.scene.spot([0, 0, 0]).metre); return; }
    const hit = yard.who(e.clientX, e.clientY); if (!hit) { if (near && !small.matches) shut(); return; }
    yard.poke(hit.id, hit.at, hit.to); noise.squeak(); if (walking) return;
    if (near === hit.id) { if (Math.random() < 0.35) gary.say(POKE[Math.floor(Math.random() * POKE.length)], { face: 'brow' }); } else open(hit.id);
  });
  canvas.addEventListener('wheel', (e) => { if (!near && !walking) { const [a, b] = reach(); if (a !== b) stroll(steer + (e.deltaX || e.deltaY) * 0.004); } }, { passive: true });
}
function step(by) { const order = [...yard.stands.values()].filter((s) => promise(s.id)).sort((a, b) => a.at[0] - b.at[0]).map((s) => s.id), i = order.indexOf(near); if (i >= 0) { noise.creak(); open(order[(i + by + order.length) % order.length]); } }
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input, textarea') || $('#about').open) { if (e.key === 'Escape') e.target.blur?.(); return; }
  if (e.key === 'Escape') { if (panel === 'garage') $('#garage .shut').click(); else if (panel === 'board') $('#board .shut').click(); else if (near) shut(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const by = e.key === 'ArrowRight' ? 1 : -1; if (near) step(by); else if (!walking) stroll(steer + by * 1.6); }
});

// ---------------------------------------------------------------- start
export async function start() {
  gary.build(); $('#told').addEventListener('submit', told); $('#to-board').innerHTML = ART.board; $('#to-board').setAttribute('aria-label', 'What Gary did this morning'); $('#to-board').onclick = board; $('#to-garage').onclick = garage;
  const loud = () => { $('#sound').innerHTML = noise.on ? ART.loud : ART.mute; $('#sound').setAttribute('aria-pressed', noise.on); $('#sound').setAttribute('aria-label', noise.on ? 'Sound is on' : 'Sound is off'); }; loud(); $('#sound').onclick = () => { noise.toggle(lawn?.up.length ?? 6); loud(); };
  const neighbor = location.pathname.endsWith('/neighbors');
  const got = await fetch(`api/lawn${neighbor ? '?as=neighbor' : ''}`).then((r) => r.json()); if (got.error) { $('#night p').textContent = got.error; return; } take(got);
  $('#whose').append(lawn.as === 'visitor' ? 'A sample lawn, yours to try. Sam, the people and the letters are made up. ' : lawn.as === 'neighbor' ? 'You’re a neighbor. You see who stands here, not what they’re owed. ' : '', el('button', { onclick: about }, 'How this works'));
  if (neighbor) { $('#told').hidden = $('#corner').hidden = true; }
  hang();
  const canvas = $('#yard'), size = () => { yard.size(innerWidth, innerHeight); yard.foot = (innerHeight - $('#told').offsetTop + 76) / innerHeight; for (const s of signs.values()) s.w = s.h = undefined; if (near) { yard.frame(room()); yard.closeup(near); } else yard.overview(steer); };
  try { yard = new Yard(canvas, { dots: q.has('dots') ? +q.get('dots') : undefined, workers: q.has('workers') ? +q.get('workers') : undefined, still: calm.matches }); yard.size(innerWidth, innerHeight); await yard.build(new URL('./', import.meta.url).href); } catch (e) { console.warn(e.message); body.classList.add('plain'); yard = new Plain(); size(); }
  addEventListener('resize', size); size(); yard.overview(steer); yard.jump(); yard.lights([0, 0, 0, 0, 0.6]); hands(canvas);
  await Promise.all(lawn.up.map((p) => bring(p)));
  if (!q.has('film') && !body.classList.contains('plain')) run();
  globalThis.lawnTest = { yard, lawn: () => lawn, renew: async () => { take(await api('lawn')); hang(); breathe(); }, open, shut, board, walk, garage, about, lightsOn, gary, place, breathe, chase, signs, noise, ready: true };
  if (q.has('film')) return;
  await lightsOn(); setInterval(breathe, 1000); await sleep(3.2);
  const flat = lawn.up.filter((p) => airAt(p, now()) < 0.12).length; if (near || walking) return;
  gary.say(body.classList.contains('plain') ? 'Your computer can’t draw the lawn. The signs still work.' : lawn.as === 'visitor' ? 'Evening. That’s Sam’s lawn. Everybody Sam ever said “I will” to.' : !lawn.up.length ? 'Nice empty lawn. Who’d you tell something lately?' : flat ? `${flat === 1 ? 'One' : flat} of them didn’t get up today.` : 'Everybody’s standing. Don’t get used to it.', { stay: 7 });
}
function run() {
  let last = performance.now(), slow = 0, n = 0;
  const frame = (t) => {
    requestAnimationFrame(frame); if (document.hidden) { last = t; return; }
    const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t; chase(yard.time); yard.tick(dt); place();
    // Fewer dots before fewer pictures
    slow += dt > 0.026 ? 1 : 0; if (++n === 90) { if (slow > 45 && yard.scene.dots > 0.8 && lit) { yard.scene.dots = Math.max(0.75, yard.scene.dots * 0.82); yard.scene.W = 0; yard.size(innerWidth, innerHeight); } n = slow = 0; }
  };
  requestAnimationFrame(frame);
}
start();
