import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lawn } from '../server/index.js';
import { Gateway } from '../server/gateway.js';
import { label } from '../server/garage.js';
import { fakeGateway, NOON } from './gateway.js';

let g, l, at, data;
before(async () => {
  data = mkdtempSync(join(tmpdir(), 'lawn-')); process.env.LETDOWN_EACH = '3';
  g = await fakeGateway({ model: (ask) => (ask.messages.at(-1).content.includes('Weigh it') ? '{"weight":"done","line":"Kept. In writing."}' : ask.messages.at(-1).content.includes('Sew the inflatable') ? '{"who":"Dad","what":"fix his printer","design":{"prop":"printer"},"line":"There he goes."}' : '{"subject":"The printer","body":"Hi Dad, the roller is here. Can I come over?","line":"Send it."}') });
  l = lawn({ data, zone: 'America/Los_Angeles', name: 'Robin', gateway: new Gateway({ places: [g.place] }), now: () => NOON });
  await new Promise((ok) => l.server.listen(0, '127.0.0.1', ok));
  at = `http://127.0.0.1:${l.server.address().port}`;
});
after(async () => { l.server.closeAllConnections(); await new Promise((ok) => l.server.close(ok)); await g.close(); rmSync(data, { recursive: true }); });

const post = (path, body, cookie, more = {}) => fetch(`${at}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-lawn': '1', ...(cookie ? { cookie } : {}), ...more }, body: JSON.stringify(body) });
const owner = () => `gate=${l.key}`;

test('a visitor gets a sample lawn, the same one on the next visit', async () => {
  const r = await fetch(`${at}/api/lawn`), cookie = r.headers.get('set-cookie').split(';')[0], a = await r.json();
  assert.equal(a.as, 'visitor');
  assert.equal(a.up.length, 6);
  await post('gone', { id: a.up[0].id }, cookie);
  assert.equal((await (await fetch(`${at}/api/lawn`, { headers: { cookie } })).json()).up.length, 5);
  assert.equal((await (await fetch(`${at}/api/lawn`)).json()).up.length, 6, 'and nobody else’s');
});

test('the gate opens with the key and with nothing else', async () => {
  assert.equal((await fetch(`${at}/me?key=nope`)).status, 403);
  const r = await fetch(`${at}/me?key=${l.key}`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  assert.equal((await (await fetch(`${at}/api/lawn`, { headers: { cookie: owner() } })).json()).as, 'owner');
  assert.equal(statSync(join(data, 'gate-key')).mode & 0o777, 0o600);
});

test('a promise goes up, is written into the book, is kept, and its box lands in Box', async () => {
  const up = await (await post('promise', { text: 'I told Dad I’d fix his printer by Sunday' }, owner())).json();
  assert.equal(up.lawn.up[0].who, 'Dad');
  const did = await (await post('did', { id: up.id, said: 'It prints.' }, owner())).json();
  assert.equal(did.kept, true);
  assert.equal(did.strokes, 4);
  assert.equal(did.lawn.garage[0].who, 'Dad');
  for (let i = 0; i < 40 && !g.files.length; i++) await new Promise((ok) => setTimeout(ok, 25));
  assert.equal(g.folders[0].name, 'The Garage');
  assert.match(g.files[0], /1 PROMISE, KEPT/);
  assert.match(readFileSync(join(data, 'book.jsonl'), 'utf8'), /"kind":"promise".*\n.*"kind":"did"/);
});

test('a letter leaves only with the owner’s cookie and its own slip, and once', async () => {
  const { id } = await (await post('promise', { text: 'I told Dad I’d fix his printer' }, owner())).json(), letter = await (await post('letter', { id }, owner())).json(), mail = { id, to: 'dad@example.com', subject: letter.subject, body: letter.body };
  assert.equal(letter.mail, true);
  assert.equal((await post('send', mail, owner())).status, 409);
  assert.equal((await post('send', { ...mail, slip: 'guess' }, owner())).status, 409);
  assert.equal(g.sent.length, 0);
  assert.equal((await post('send', { ...mail, slip: letter.slip }, owner())).status, 200);
  assert.equal(g.sent.length, 1);
  assert.match(g.sent[0], /^To: dad@example.com\r\nSubject: The printer\r\n/);
  assert.equal((await post('send', { ...mail, slip: letter.slip }, owner())).status, 409, 'a slip is good for one letter');
});

test('a visitor can’t send, and other pages can’t post', async () => {
  const r = await fetch(`${at}/api/lawn`), cookie = r.headers.get('set-cookie').split(';')[0], { up } = await r.json();
  assert.equal((await post('send', { id: up[0].id, to: 'a@example.com', subject: 'x', body: 'y', slip: 'z' }, cookie)).status, 403);
  assert.equal((await post('promise', { text: 'x' }, owner(), { 'x-lawn': '' })).status, 400);
  assert.equal((await post('promise', { text: 'x' }, owner(), { 'content-type': 'text/plain' })).status, 400);
});

test('a visitor’s Gary runs out of credit and goes on by heart', async () => {
  const cookie = (await fetch(`${at}/api/lawn`)).headers.get('set-cookie').split(';')[0], by = [];
  for (let i = 0; i < 5; i++) by.push((await (await post('promise', { text: 'I told Bo I’d call him' }, cookie)).json()).by);
  assert.deepEqual(by, ['model', 'model', 'model', 'heart', 'heart']);
});

test('the fence is closed until the owner opens it, and then shows names and air, not the promise', async () => {
  assert.equal((await fetch(`${at}/api/lawn?as=neighbor`)).status, 403);
  await post('fence', { open: true }, owner());
  const seen = await (await fetch(`${at}/api/lawn?as=neighbor`)).json();
  assert.ok(seen.up.length > 0);
  assert.ok(seen.up.every((p) => p.who && p.what === undefined && p.story === undefined && p.letter === undefined));
});

test('nothing outside the page’s folder is served', async () => {
  for (const path of ['/..%2fserver%2findex.js', '/%2e%2e/package.json', '/data/gate-key', '/nothing']) assert.equal((await fetch(`${at}${path}`)).status, 404, path);
  assert.match((await fetch(at)).headers.get('content-security-policy'), /default-src 'self'/);
});

test('what stands on a box label is text, not markup', () => {
  assert.doesNotMatch(label({ who: '<script>', what: 'a & b', story: [], made: NOON, over: NOON }, 'UTC'), /<script>/);
});
