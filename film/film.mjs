// Films the lawn. The page runs on a clock of its own that this program moves on by one picture at a time, a hand on the
// screen does what story.mjs says. Everything you see is the page. No model is connected: Gary speaks by heart.
//
//   node film/film.mjs log                              says what happens when
//   node film/film.mjs still 12.5 a.jpg 30 b.jpg        draws some moments
//   node film/film.mjs frames <folder> <part> <parts>   draws one part of the film; pictures that are there are left alone
//   node film/film.mjs sound <fx.wav> <events.json>     the sounds of the page, from the list of who does what when. Makes
//                                                       the list first if it isn't there, which takes as long as the film
//
// CHROME is the browser, PLAYWRIGHT is where playwright-core is.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lawn } from '../server/index.js';
import { Gateway } from '../server/gateway.js';
import './chance.mjs';

const { ACTS, EVENING, LONG, MORNING } = await import(process.env.STORY ?? './story.mjs');
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const [mode, ...rest] = process.argv.slice(2), { WIDTH = 1440, HEIGHT = 810, SCALE = 16 / 9, DOTS = 4 / 3, RATE = 60 } = process.env;

const data = mkdtempSync(join(tmpdir(), 'film-'));
let time = EVENING;
const { server } = lawn({ data, zone: 'America/Los_Angeles', gateway: new Gateway({ places: [] }), now: () => time });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: +WIDTH, height: +HEIGHT }, deviceScaleFactor: +SCALE }), page = await context.newPage();
page.on('pageerror', (e) => console.error(e.stack));
await page.exposeFunction('morningComes', () => { time = MORNING; });
await page.addInitScript(clockwork, EVENING);
await page.goto(`http://127.0.0.1:${server.address().port}/?film=1&workers=0&dots=${DOTS}`);
for (let n = 0; !(await page.evaluate(async () => { await clock.settle(); await clock.on(20); return Boolean(globalThis.lawnTest?.ready); })); n++) if (n > 1500) throw new Error('The page did not start');
await page.evaluate(direct, { acts: ACTS, dt: 1 / RATE });

// A clock that only moves when it is told to
function clockwork(start) {
  const real = { later: window.setTimeout.bind(window), fetch: window.fetch.bind(window) }, clock = (window.clock = { t: 0, real, list: [], asked: 0, id: 1 });
  let seed = 11;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  Date.now = () => start + clock.t; performance.now = () => clock.t;
  window.setTimeout = (f, ms = 0, ...a) => { clock.list.push({ id: ++clock.id, at: clock.t + Math.max(0, +ms || 0), f: () => f(...a) }); return clock.id; };
  window.setInterval = (f, ms) => { const id = ++clock.id, again = () => { f(); clock.list.push({ id, at: clock.t + ms, f: again }); }; clock.list.push({ id, at: clock.t + ms, f: again }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { clock.list = clock.list.filter((x) => x.id !== id); };
  window.requestAnimationFrame = (f) => window.setTimeout(() => f(clock.t), 1);
  window.fetch = async (...a) => { clock.asked++; try { const r = await real.fetch(...a), all = await r.arrayBuffer(); return new Response(r.status === 204 ? null : all, { status: r.status, headers: r.headers }); } finally { clock.asked--; } };
  // One turn of the browser's own loop, and longer while an answer is on its way
  const post = new MessageChannel(), wait = []; post.port1.onmessage = () => wait.shift()?.();
  const rest = () => new Promise((ok) => { if (clock.asked) real.later(ok, 1); else { wait.push(ok); post.port2.postMessage(0); } });
  clock.settle = async () => { do { for (let i = 0; i < 4; i++) await rest(); } while (clock.asked); };
  clock.on = async (ms) => {
    const end = clock.t + ms;
    for (;;) { const next = clock.list.filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!next) break; clock.list.splice(clock.list.indexOf(next), 1); clock.t = Math.max(clock.t, next.at); next.f(); await clock.settle(); }
    clock.t = end;
  };
}

// Runs in the page: the hand, the labels, the camera of the opening, and an ear that writes down every sound
async function direct({ acts, dt }) {
  const T = globalThis.lawnTest, { yard } = T, $ = (s) => document.querySelector(s), film = (window.film = { t: 0, log: [] }), log = (what, ...a) => film.gap || film.log.push([+film.t.toFixed(3), what, ...a]);
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    #corner, #whose, #night p { visibility: hidden !important; } body.walking #corner { visibility: hidden !important; }
    body.over #signs { opacity: 0 !important; } body.over #gary { transform: translateY(110%); }
    body.bare #told { transform: translate(-50%, 170%) !important; opacity: 0; } body.bare #gary { transform: translateY(110%); }
    #film-hand { position: fixed; z-index: 90; left: 0; top: 0; width: 46px; height: 58px; filter: drop-shadow(0 6px 7px #06081a99); transform-origin: 6px 4px; }
    #film-ring { position: fixed; z-index: 89; left: 0; top: 0; width: 60px; height: 60px; margin: -30px 0 0 -30px; border: 5px solid #ffd23e; border-radius: 50%; opacity: 0; }
    #film-label { position: fixed; z-index: 80; left: 50%; bottom: 20px; max-width: 900px; background: #ffd23e; color: #1b2145; border: 5px solid #1b2145; border-radius: 14px; padding: 13px 26px 17px; font: 400 33px/1.08 Bagel, sans-serif; text-align: center; white-space: nowrap; box-shadow: 0 8px 0 #1b2145, 0 18px 40px #06081a99; }
    body.near #film-label { left: 55.8%; font-size: 31px; } body.walking #film-label { left: 62%; bottom: auto; top: 26px; }
    #film-end { position: fixed; z-index: 95; left: 0; right: 0; bottom: 58px; text-align: center; color: #fff; font: 700 38px/1.25 Box, sans-serif; text-shadow: 0 2px 14px #06081a, 0 0 4px #06081a; opacity: 0; } #film-end small { display: block; font: 500 24px/1.35 Talk, sans-serif; color: #cfd6ff; margin-top: 8px; }
    #film-black { position: fixed; inset: 0; z-index: 99; background: #05060f; pointer-events: none; }` }));
  const put = (id, html = '') => { const e = Object.assign(document.createElement('div'), { id, innerHTML: html }); document.body.append(e); return e; };
  const hand = put('film-hand', '<svg viewBox="0 0 46 58"><path d="M5 4v41l10-9 7 17 9-4-7-16h14z" fill="#fff" stroke="#1b2145" stroke-width="5" stroke-linejoin="round"/></svg>'), ring = put('film-ring'), black = put('film-black'), end = put('film-end', 'An agent for the 12 Days of Hack-mas<small>It lives on a Fly.io Sprite and holds none of your keys.</small>');
  [...$('#signs').children].forEach((li, i) => li.firstChild.style.setProperty('--tilt', `${[-1.6, 1.2, -0.8, 1.6, -1.2, 0.8][i % 6]}deg`));
  for (const name of ['click', 'blowers', 'pump', 'pfft', 'sigh', 'squeak', 'creak', 'paper', 'unplug', 'sew', 'thump', 'roll', 'cheer']) T.noise[name] = (...a) => log(name, ...a);
  T.noise.mumble = (text) => log('say', text);
  document.querySelectorAll('.sheet').forEach((e) => e.scrollTo(0, 0));
  Element.prototype.scrollTo = function ({ top }) { this.want = top; };

  const seen = { x: 1010, y: 650, show: 0, press: 0, from: null }, soft = (u) => u * u * u * (u * (6 * u - 15) + 10), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const words = (l, t) => [...l].find((b) => b.textContent.includes(t));
  const target = ([, what, a]) => (what === 'button' ? words(document.querySelectorAll('#box button, #board button'), a) : what === 'press' || what === 'type' ? $(a) : what === 'sign' ? words(document.querySelectorAll('.sign'), a) : null);
  let label = null, typing = null, i = 0, ending = null;
  const DO = {
    eye(g) { yard.near = null; yard.goal = { ...yard.goal, ...g }; if (!film.t) yard.jump(); },
    bare(on) { document.body.classList.toggle('bare', on); },
    lights() { T.lightsOn(); log('lights'); },
    stroll(x) { yard.overview(x); },
    say(text, stay) { T.gary.say(text, { stay }); },
    label(text, long) { label?.e.remove(); label = { e: put('film-label', text), at: film.t, long }; log('label', text); },
    async morning() { await window.morningComes(); await T.renew(); log('morning'); },
    dark() { log('dark'); ending = film.t; document.body.classList.add('over'); for (const s of yard.stands.values()) { s.lamp = 0; yard.air(s.id, 0, 0.16); } },
    end() { log('end'); },
    type(at, text) { const e = $(at); e.focus({ preventScroll: true }); e.value = ''; typing = { e, text, n: 0, at: film.t }; },
    button() {}, press() {}, sign() {},
  };
  const click = (act) => { const e = target(act); if (!e) { console.error(`nothing to press for ${act}`); return; } seen.press = 1; log('press', act[2]); e.click(); };

  film.step = async (draw = true) => {
    // The hand goes to what comes next and is there in time
    const next = acts.slice(i).find((a) => ['button', 'press', 'sign', 'type'].includes(a[1])), lead = 0.72;
    if (next && next[0] - film.t < lead && next[0] - film.t < 3) {
      const e = target(next); if (e) { seen.from ??= { x: seen.x, y: seen.y, t: film.t }; const r = e.getBoundingClientRect(), wide = next[1] === 'type' ? 0.35 : 0.62, u = soft(clamp((film.t - seen.from.t) / Math.max(0.05, next[0] - seen.from.t), 0, 1)), bend = Math.sin(Math.PI * u) * -26; seen.x = seen.from.x + (r.left + r.width * wide - seen.from.x) * u; seen.y = seen.from.y + (r.top + r.height * 0.55 - seen.from.y) * u + bend; seen.show = 1; }
    }
    film.t += dt;
    while (i < acts.length && acts[i][0] <= film.t + 1e-6) { const [, what, ...a] = acts[i]; if (['button', 'press', 'sign'].includes(what)) { click(acts[i]); seen.from = null; } else if (what === 'type') { seen.press = 1; seen.from = null; } if (what === 'skip') { i++; film.gap = true; for (let k = 0; k < Math.round(a[0] / dt); k++) { film.t -= dt; await film.step(false); } film.gap = false; T.gary.say(''); continue; } i++; await DO[what](...a); }
    if (typing) { const n = Math.min(typing.text.length, Math.floor((film.t - typing.at - 0.25) * 19)); if (n > typing.n) { typing.n = n; typing.e.value = typing.text.slice(0, n); typing.e.scrollLeft = 1e5; log('key', typing.text[n - 1]); } if (n === typing.text.length) typing = null; }
    await clock.settle(); await clock.on(dt * 1000); await clock.settle();
    for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime || 0) + dt * 1000; }
    for (const s of document.querySelectorAll('.sheet')) if (s.want !== undefined) s.scrollTop += (Math.min(s.want, s.scrollHeight) - s.scrollTop) * (1 - Math.exp(-dt * 7));
    if (Math.floor(film.t) !== Math.floor(film.t - dt)) T.breathe();
    if (ending) { const u = film.t - ending, off = (a) => (u > a ? 0 : 1); yard.lights([0.62 * off(0.9), 0.7 * off(0.35), 0.7 * off(0.6), u > 3.4 ? 0.95 : 0.95 * (Math.sin(u * 47) * Math.sin(u * 31) > -0.35 ? 1 : 0.25), 1]); end.style.opacity = clamp((u - 1.7) / 0.6, 0, 1); black.style.opacity = clamp((u - 5.2) / 0.8, 0, 1); } else { T.chase(yard.time); black.style.opacity = clamp(1 - film.t / 0.5, 0, 1); }
    // Labels pop up like the ones on a box, and drop away
    if (label) { const u = film.t - label.at, a = clamp(u / 0.42, 0, 1), b = clamp((u - label.long) / 0.22, 0, 1), pop = 1 - Math.exp(-6 * a) * Math.cos(9 * a); label.e.style.transform = `translate(-50%, ${b * (document.body.classList.contains('walking') ? -150 : 150)}px) scale(${a < 1 ? pop : 1}) rotate(-1.2deg)`; label.e.style.opacity = u > 0 ? 1 - b : 0; if (b >= 1) { label.e.remove(); label = null; } }
    seen.press *= Math.exp(-dt * 7); if (!next || next[0] - film.t > 3.4) seen.show = 0; seen.alpha = (seen.alpha ?? 0) + (seen.show - (seen.alpha ?? 0)) * (1 - Math.exp(-dt * 9));
    hand.style.transform = `translate(${seen.x - 6}px, ${seen.y - 4}px) scale(${1 - 0.2 * seen.press})`; hand.style.opacity = seen.alpha; ring.style.transform = `translate(${seen.x}px, ${seen.y}px) scale(${1.5 - seen.press})`; ring.style.opacity = seen.press * 0.9 * seen.alpha;
    yard.tick(dt, draw); T.place();
  };
  await document.fonts.ready; await Promise.all([...document.images].map((x) => x.decode().catch(() => 0))); await clock.settle();
}

const go = (to, draw = false) => page.evaluate(async ([to, draw, dt]) => { while (film.t < to - dt / 2) await film.step(draw && film.t >= to - 1.5 * dt); }, [to, draw, 1 / RATE]);
const shoot = async (file) => { writeFileSync(`${file}.half`, await page.screenshot({ type: 'jpeg', quality: 94, timeout: 0 })); renameSync(`${file}.half`, file); };

if (mode === 'still') {
  const wanted = []; for (let i = 0; i < rest.length; i += 2) wanted.push([+rest[i], rest[i + 1]]);
  for (const [t, file] of wanted.sort((a, b) => a[0] - b[0])) { await go(Math.round(t * RATE) / RATE, true); await shoot(file); console.log(t, file); }
} else if (mode === 'frames') {
  const [folder, part = 0, parts = 1] = rest, all = LONG * RATE, start = Date.now(); let n = 0;
  mkdirSync(folder, { recursive: true });
  for (let k = Math.floor((all * part) / parts); k < Math.floor((all * (+part + 1)) / parts); k++) { const file = join(folder, `${String(k).padStart(5, '0')}.jpg`); if (existsSync(file)) continue; await go((k + 1) / RATE, true); await shoot(file); n++; }
  console.log(`${n} pictures, ${((Date.now() - start) / 1000 / Math.max(1, n)).toFixed(2)} s each`);
} else if (mode === 'log' || mode === 'sound') {
  const there = mode === 'sound' && existsSync(rest[1]);
  if (!there) for (let t = 5; t < LONG + 5; t += 5) await go(Math.min(t, LONG));
  const events = there ? JSON.parse(readFileSync(rest[1], 'utf8')) : await page.evaluate(() => film.log);
  if (mode === 'log') for (const [t, ...e] of events) { if (e[0] !== 'key') console.log(String(t).padStart(7), e.join('  ')); } else {
    writeFileSync(rest[1], JSON.stringify(events));
    const bytes = await page.evaluate(async ([events, long]) => {
      const { Noise } = await import('./sound.js'), a = new OfflineAudioContext(2, long * 48000, 48000), n = new Noise();
      n.on = true; n.build(a); n.wake = () => true; let at = 0; Object.defineProperty(n, 't', { get: () => at });
      n.key = () => n.puff(at, 0.035, { from: 2300 + Math.random() * 900, to: 1200, q: 2.2, loud: 0.13 }); n.press = () => n.puff(at, 0.03, { from: 3000, to: 1500, q: 2, loud: 0.3 });
      // The blowers hum all the time. In the film they are farther away
      const blow = n.blowers.bind(n); n.blowers = (k) => { const first = !n.hum; blow(k); if (first && n.hum) { const far = a.createGain(); far.gain.value = 0.4; n.hum.disconnect(); n.hum.connect(far).connect(n.main); } };
      n.dark = () => { [0.35, 0.6, 0.9].forEach((d) => { at += d === 0.35 ? d : 0.27; n.click(); }); n.blowers(0); n.hum?.gain.setTargetAtTime(0.0001, at, 0.7); };
      for (const [t, what, ...args] of events) { at = t; if (typeof n[what] === 'function' && what !== 'mumble') n[what](...args); }
      const b = await a.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1); window.pcm = new Float32Array(l.length * 2); l.forEach((v, i) => { window.pcm[2 * i] = v; window.pcm[2 * i + 1] = r[i]; }); return window.pcm.byteLength;
    }, [events, LONG]);
    const parts = []; for (let i = 0; i < bytes; i += 6e6) parts.push(Buffer.from(await page.evaluate(([i, e]) => { const u = new Uint8Array(window.pcm.buffer, i, Math.min(e, window.pcm.byteLength - i)); let s = ''; for (let k = 0; k < u.length; k += 0x6000) s += String.fromCharCode(...u.subarray(k, k + 0x6000)); return btoa(s); }, [i, 6e6]), 'base64'));
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + bytes, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(384000, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(bytes, 40);
    writeFileSync(rest[0], Buffer.concat([h, ...parts])); console.log(rest[0], events.length, 'events');
  }
}
await browser.close(); server.closeAllConnections(); server.close(); rmSync(data, { recursive: true });
