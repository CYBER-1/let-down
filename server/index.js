// The server of the lawn. One small Node program without packages: it runs on a Fly.io Sprite, sleeps with it, and wakes
// up when somebody opens the page.
//
//   /              your lawn if this browser knows the gate key, otherwise a sample lawn of the visitor's own
//   /me?key=…      the gate: puts the key into a cookie
//   /neighbors     who stands on the owner's lawn and how much air they have, if the owner has opened the fence

import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { airAt } from '../site/air.js';
import { sewable } from '../site/words.js';
import { Book } from './book.js';
import { Brain } from './brain.js';
import { Garage } from './garage.js';
import { Gary } from './gary.js';
import { Gateway } from './gateway.js';
import { Mail } from './mail.js';
import { Purse, paid } from './limit.js';
import { byHeart } from './lines.js';
import { evening } from './rules.js';
import { sampleBook, sampleMail } from './sample.js';
import { walk } from './walk.js';

const HERE = dirname(dirname(fileURLToPath(import.meta.url))), SITE = join(HERE, 'site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const SAFE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; frame-ancestors *; base-uri 'none'; form-action 'self'" };
const same = (a, b) => { const x = createHash('sha256').update(String(a)).digest(), y = createHash('sha256').update(String(b)).digest(); return timingSafeEqual(x, y); };
const bad = (status, message) => Object.assign(new Error(message), { status });

export function lawn({ data = process.env.LETDOWN_DATA ?? join(HERE, 'data'), zone = process.env.LETDOWN_ZONE ?? 'America/Los_Angeles', name = process.env.LETDOWN_NAME ?? '', gateway = new Gateway(), now = Date.now } = {}) {
  mkdirSync(data, { recursive: true, mode: 0o700 });
  const keyFile = join(data, 'gate-key');
  if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(24).toString('base64url'), { mode: 0o600 });
  const key = readFileSync(keyFile, 'utf8').trim(), brain = new Brain(gateway), purse = new Purse({ now }), garage = new Garage(gateway);
  const own = { owner: true, book: new Book(join(data, 'book.jsonl'), now), brain, mail: new Mail(gateway), gary: new Gary(brain, { zone, name, now }), slips: new Map() };
  own.book.seen = new Set(own.book.walks.flatMap((w) => w.read ?? []));
  const visitors = new Map();

  const cookies = (req) => Object.fromEntries((req.headers.cookie ?? '').split(/;\s*/).filter(Boolean).map((c) => c.split(/=(.*)/s).slice(0, 2)));
  const safe = (req) => ((req.headers['x-forwarded-proto'] ?? '').startsWith('https') ? '; Secure' : '');

  // Whose lawn is this? The owner's with the key, otherwise a visitor's own sample, kept in memory for as long as there is room
  function yard(req, res) {
    const c = cookies(req);
    if (c.gate && same(c.gate, key)) return own;
    if (c.yard && visitors.has(c.yard)) { const y = visitors.get(c.yard); visitors.delete(c.yard); visitors.set(c.yard, y); return y; }
    for (const [k, v] of visitors) if (now() - v.at > 864e5) visitors.delete(k);
    const who = randomBytes(9).toString('base64url'), ai = paid(brain, purse, who);
    const y = { owner: false, at: now(), book: sampleBook(now, zone), brain: ai, mail: sampleMail(now, zone), gary: new Gary(ai, { zone, name: 'Sam', now }), slips: new Map() };
    visitors.set(who, y);
    while (visitors.size > 400) visitors.delete(visitors.keys().next().value);
    res.setHeader('set-cookie', `yard=${who}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${safe(req)}`);
    return y;
  }

  const one = (y, id) => { const p = y.book.promises.get(String(id)); if (!p) throw bad(404, 'Nobody by that name on the lawn.'); return p; };
  const say = (v, most) => { const s = String(v ?? '').trim(); if (!s) throw bad(400, 'Say something first.'); if (s.length > most) throw bad(400, `That’s a speech. ${most} characters will do.`); return s; };

  const POST = {
    async promise(y, { text, made }) {
      if ([...y.book.promises.values()].filter((p) => p.state === 'up').length >= 14) throw bad(409, 'The lawn is full. Deal with somebody first.');
      const got = await y.gary.hear(say(text, 400));
      if (got.care || got.unclear) return got;
      return { id: y.book.promise(got.who, got.what, { due: got.due, design: sewable(got.design), line: got.line, made, from: { kind: 'told' } }).id, line: got.line, by: got.by };
    },
    async did(y, { id, said }) {
      const p = one(y, id); if (p.state !== 'up') throw bad(409, 'That one is not on the lawn any more.');
      const text = say(said, 400), got = await y.gary.weigh(p, text);
      if (got.care) return got;
      const before = airAt(p, now());
      y.book.write('did', { id: p.id, said: text, weight: got.weight, line: got.line });
      if (y.owner && got.weight === 'done') garage.put(p, zone).then((box) => box && y.book.write('boxed', { id: p.id, box })).catch((e) => console.error(`The garage door is stuck: ${e.message}`));
      return { ...got, before, air: airAt(p, now()), kept: p.state === 'kept' };
    },
    async letter(y, { id, about, notes }) {
      const p = one(y, id), got = await y.gary.letter(p, about === 'down' ? 'down' : 'next', String(notes ?? '').slice(0, 300)), slip = randomBytes(12).toString('base64url');
      y.book.write('letter', { id: p.id, about: about === 'down' ? 'down' : 'next', subject: got.subject, body: got.body });
      y.slips.set(p.id, slip);
      return { ...got, slip, mail: Boolean(y.owner && await y.mail.connection().catch(() => null)) };
    },
    // Sends one letter from the owner's mail. It needs the slip that came with the letter, the owner's cookie and the
    // owner's click; the model has no way to get here.
    async send(y, { id, to, subject, body, slip }) {
      const p = one(y, id);
      if (!y.owner) throw bad(403, 'This is a sample lawn. Nothing leaves it.');
      if (!slip || y.slips.get(p.id) !== slip) throw bad(409, 'Open the letter again first.');
      y.slips.delete(p.id);
      await y.mail.send({ to: say(to, 200), subject: say(subject, 120), body: say(body, 4000) });
      y.book.write('sent', { id: p.id, to, subject });
      return { sent: true };
    },
    async down(y, { id }) { const p = one(y, id); if (p.state !== 'up') throw bad(409, 'Already down.'); const says = byHeart('down', { who: p.who }); y.book.write('down', { id: p.id, line: says }); return { line: says }; },
    async change(y, { id, who, what, day }) {
      const p = one(y, id), to = {};
      if (who !== undefined) to.who = say(who, 28);
      if (what !== undefined) to.what = say(what, 90);
      if (day !== undefined) { if (day && !/^20\d\d-\d\d-\d\d$/.test(day)) throw bad(400, 'That is not a day.'); to.due = day ? evening(day, zone) : null; }
      y.book.write('change', { id: p.id, to });
      return {};
    },
    async gone(y, { id }) { y.book.write('gone', { id: one(y, id).id }); return {}; },
    async fence(y, { open }) { if (!y.owner) throw bad(403, 'Not your fence.'); y.book.write('fence', { open: Boolean(open) }); return { open: Boolean(open) }; },
  };

  // Gary walks while you watch: one line of JSON for each thing he does
  async function goWalk(y, res) {
    if (y.walking) throw bad(409, 'He’s already out there.');
    y.walking = true;
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', ...SAFE });
    try { const r = await walk({ ...y, tell: (s) => { const all = y.book.lawn(); res.write(`${JSON.stringify({ ...s, p: s.id && [...all.up, ...all.garage].find((p) => p.id === s.id) })}\n`); } }); res.end(`${JSON.stringify({ do: 'end', by: r.by, trouble: y.owner ? r.trouble : null })}\n`); } finally { y.walking = false; }
  }

  async function body(req) {
    if (!/^application\/json/.test(req.headers['content-type'] ?? '') || !req.headers['x-lawn']) throw bad(400, 'Not from this page.');
    let s = '';
    for await (const c of req) { s += c; if (s.length > 12e3) throw bad(413, 'Too long.'); }
    try { return s ? JSON.parse(s) : {}; } catch { throw bad(400, 'That was not JSON.'); }
  }

  function file(req, res, path) {
    const at = normalize(join(SITE, path));
    if (!at.startsWith(SITE) || !existsSync(at) || !statSync(at).isFile()) throw bad(404, 'Nothing here but snow.');
    const s = statSync(at), tag = `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`, head = { 'content-type': TYPES[extname(at)] ?? 'application/octet-stream', etag: tag, 'cache-control': extname(at) === '.html' ? 'no-cache' : 'public, max-age=3600', ...SAFE };
    if (req.headers['if-none-match'] === tag) return res.writeHead(304, head).end();
    res.writeHead(200, { ...head, 'content-length': s.size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(at).pipe(res);
  }

  const json = (res, data, status = 200) => res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SAFE }).end(JSON.stringify(data));

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://lawn'), path = url.pathname;
    try {
      if (req.method === 'GET' && path === '/me') {
        if (!same(url.searchParams.get('key') ?? '', key)) throw bad(403, 'Wrong gate.');
        return res.writeHead(302, { 'set-cookie': `gate=${key}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${safe(req)}`, location: '/', ...SAFE }).end();
      }
      if (path === '/api/lawn' && req.method === 'GET') {
        if (url.searchParams.get('as') === 'neighbor') { if (!own.book.fence) throw bad(403, 'The fence is closed.'); return json(res, { ...own.book.lawn('neighbor'), as: 'neighbor' }); }
        const y = yard(req, res), line_ = await brain.line().catch(() => null);
        return json(res, { ...y.book.lawn(), as: y.owner ? 'owner' : 'visitor', zone, name: y.gary.name, fence: Boolean(own.book.fence) && y.owner, gary: line_ ? 'in' : 'by heart', mail: y.owner ? Boolean(await y.mail.connection().catch(() => null)) : 'sample' });
      }
      if (path === '/api/connections' && req.method === 'GET') { const y = yard(req, res); if (!y.owner) throw bad(403, 'Not your garage.'); const l = await gateway.list(true); return json(res, { connected: l.connected.map((c) => c.provider), available: l.available, error: l.error }); }
      if (path.startsWith('/api/') && req.method === 'POST') {
        const what = path.slice(5), y = yard(req, res), data = await body(req);
        if (what === 'walk') return await goWalk(y, res);
        if (!Object.hasOwn(POST, what)) throw bad(404, 'Nothing here but snow.');
        return json(res, { ...(await POST[what](y, data)), lawn: y.book.lawn() });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw bad(405, 'Not like that.');
      return file(req, res, path === '/' || path === '/neighbors' ? '/index.html' : path);
    } catch (e) {
      if (!e.status) console.error(e);
      if (res.headersSent) return res.end();
      const message = e.status ? e.message : 'A stake came loose. Try again.';
      if (path.startsWith('/api/')) return json(res, { error: message }, e.status ?? 500);
      res.writeHead(e.status ?? 500, { 'content-type': 'text/plain; charset=utf-8', ...SAFE }).end(message);
    }
  });
  return { server, key, own, visitors, brain };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server, key } = lawn(), port = +(process.env.PORT ?? 8080);
  server.listen(port, () => console.log(`The lawn is at http://localhost:${port}\nYour gate: /me?key=${key}`));
}
