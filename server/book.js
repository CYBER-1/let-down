// The book of the lawn: every promise, every stroke of the pump and every word Gary said, one line of JSON each.
// Nothing is ever changed in it. The lawn as it stands is what you get when you read it from the first line.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { airAt, WORTH } from '../site/air.js';

export const id = () => randomBytes(6).toString('base64url').replace(/[-_]/g, 'x');

export class Book {
  // file: where the book lies. Without one (visitors) it is only kept in memory.
  constructor(file, now = Date.now) {
    this.file = file; this.now = now; this.promises = new Map(); this.walks = []; this.lines = 0;
    if (file && existsSync(file)) for (const line of readFileSync(file, 'utf8').split('\n')) if (line) this.read(JSON.parse(line));
  }

  write(kind, data) {
    const line = { t: this.now(), kind, ...data };
    this.read(line);
    if (this.file) { mkdirSync(dirname(this.file), { recursive: true }); appendFileSync(this.file, `${JSON.stringify(line)}\n`, { mode: 0o600 }); }
    return line;
  }

  read({ t, kind, ...d }) {
    this.lines++;
    const p = this.promises.get(d.id), note = (what, more = {}) => p.story.push({ t, what, ...more });
    if (kind === 'promise') this.promises.set(d.id, { ...d, state: 'up', air: d.air ?? 1, at: t, made: d.made ?? t, story: [{ t: d.made ?? t, what: 'promised', from: d.from?.kind }] });
    else if (kind === 'walk') { this.walks.push({ t, ...d }); if (this.walks.length > 30) this.walks.shift(); }
    else if (kind === 'fence') this.fence = d.open;
    else if (!p) return;
    else if (kind === 'did') {
      const air = airAt(p, t);
      note('did', { said: d.said, weight: d.weight, line: d.line });
      if (d.weight === 'done') Object.assign(p, { state: 'kept', air: 0, at: t, over: t });
      else Object.assign(p, { air: Math.min(1, air + (WORTH[d.weight] ?? 0)), at: t });
      p.line = d.line;
    } else if (kind === 'line') p.line = d.line;
    else if (kind === 'letter') p.letter = { t, about: d.about, subject: d.subject, body: d.body, to: d.to };
    else if (kind === 'sent') { note('sent', { to: d.to, subject: d.subject }); p.letter = null; }
    else if (kind === 'down') { note('let down', { line: d.line }); Object.assign(p, { state: 'down', air: 0, at: t, over: t, line: d.line ?? p.line }); }
    else if (kind === 'change') {
      const air = airAt(p, t);
      note('changed', { fields: Object.keys(d.to) });
      Object.assign(p, d.to, { air, at: t });
    } else if (kind === 'boxed') p.box = d.box;
    else if (kind === 'gone') this.promises.delete(d.id);
  }

  promise(who, what, more = {}) { const key = id(); this.write('promise', { id: key, who, what, due: null, ...more }); return this.promises.get(key); }

  // The lawn as the page wants it. `as`: 'owner' sees everything, 'neighbor' sees who stands there, and how.
  lawn(as = 'owner') {
    const now = this.now(), all = [...this.promises.values()];
    const show = (p) => as === 'neighbor'
      ? { id: p.id, who: p.who, design: p.design, air: airAt(p, now), at: now, due: null, state: p.state, made: p.made }
      : { id: p.id, who: p.who, what: p.what, due: p.due, design: p.design, air: p.air, at: p.at, state: p.state, made: p.made, over: p.over, line: p.line, from: p.from, story: p.story, letter: p.letter, box: p.box };
    return {
      now, up: all.filter((p) => p.state === 'up').map(show),
      garage: all.filter((p) => p.state === 'kept').sort((a, b) => b.over - a.over).map(show),
      down: as === 'neighbor' ? [] : all.filter((p) => p.state === 'down').sort((a, b) => b.over - a.over).map(show),
      walk: as === 'neighbor' ? null : this.walks.at(-1) ?? null,
    };
  }
}
