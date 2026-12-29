// The walk. Every morning Gary goes along the lawn on his own: he reads the letters the owner has shown him since the last
// walk, hangs up what was promised in them, gives air for what was done, writes the next letter for whoever is lowest,
// and goes home. He has no tool that sends anything.
//
// He is not simply believed. Whatever he hangs up or pumps up needs a sentence from a letter, word for word, and the
// server looks it up in that letter before anything moves.

import { airAt, stance, WORTH } from '../site/air.js';
import { COLOURS, HATS, PROPS, sewable } from '../site/words.js';
import { WHO, invented, line, spoken } from './gary.js';
import { byHeart } from './lines.js';
import { dayOf, evening, parse, sew, weigh, whichDay } from './rules.js';

const flat = (s) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();
export const stands = (quote, text) => { const q = flat(String(quote ?? '')).replace(/^["'\s]+|["'\s.…]+$/g, ''); return q.split(' ').length >= 3 && flat(text).includes(q); };

const S = (about, more = {}) => ({ type: 'string', description: about, ...more });
const tool = (name, about, props, need = Object.keys(props)) => ({ name, about, takes: { type: 'object', properties: props, required: need } });

export const TOOLS = [
  tool('open_letter', 'Read one of the owner’s sent letters in full. Only the owner’s own words are shown.', { letter: S('its id, such as s3') }),
  tool('hang_up', 'Put a new inflatable on the lawn for a promise the owner made in a letter.', {
    letter: S('the id of the letter'), quote: S('the sentence with the promise, copied word for word from the letter'), who: S('the person it was promised to, at most 24 characters'), what: S('the promise in at most 9 words, beginning with a verb, for example: fix his printer'),
    prop: S('what the inflatable holds', { enum: Object.keys(PROPS) }), colour: S('its coat', { enum: COLOURS }), hat: S('its hat', { enum: HATS }), line: S('what you say about it, at most 90 characters'),
  }),
  tool('give_air', 'The owner did something for a promise that is already on the lawn, and a letter proves it.', {
    promise: S('the id of the promise, such as p2'), letter: S('the id of the letter'), quote: S('the sentence that proves it, copied word for word'), weight: S('small: one real step. big: a hard part or most of it. done: the promise itself is kept', { enum: ['small', 'big', 'done'] }), line: S('what you say about it, at most 90 characters'),
  }),
  tool('say', 'Say a line about somebody on the lawn, for the owner to find in the morning.', { promise: S('the id of the promise'), line: S('at most 90 characters') }),
  tool('pass_by', 'A letter that sounds like a promise or a step but is neither, such as an excuse or “we should”. Say what you think of it.', { letter: S('the id of the letter'), quote: S('the words you mean, copied'), line: S('at most 90 characters') }),
  tool('write_letter', 'Write the next short letter from the owner to somebody who is low on air. It stays a draft; the owner sends it or doesn’t.', { promise: S('the id of the promise'), subject: S('at most 6 words'), body: S('two to four plain sentences in the owner’s voice, only facts you were given') }),
  tool('go_home', 'The walk is over. Call this last.', { line: S('one line for the owner about this morning, at most 110 characters') }),
];

const JOB = `It is morning and you walk the lawn alone, before the owner is up. Do this, in this order:
1. Open every letter in the list. In each, look for three things. A promise the owner made to somebody (I’ll, I will, of course I can): hang_up. A step the owner took for somebody who is already on the lawn: give_air. An excuse, or a “we should” that promises nothing: pass_by. Most letters hold nothing; go on without a word.
2. For the two people lowest on air, say one line each.
3. For the one person lowest on air, write_letter.
4. go_home.
A letter to Gary is the owner telling you about somebody else: “I told Dad I’d fix his printer” is a promise to Dad. “We should” is not a promise. “Let me think about it” is not a step. A promise that already stands on the lawn is not hung up twice. Quotes are checked word for word; if a quote is refused, copy it again or let it go.`;

export async function walk({ book, mail, brain, gary, tell = () => {}, most = 34 }) {
  const now = book.now(), zone = gary.zone, last = book.walks.at(-1)?.t ?? now - 14 * 864e5, seen = book.seen ??= new Set();
  const letters = new Map(), steps = [], step = (s) => { const x = { t: book.now(), ...s }; steps.push(x); tell(x); };
  let trouble = null, end = null;
  try { if (mail.sample || await mail.connection()) for (const l of (await mail.sent(Math.min(last, now - 3 * 864e5))).filter((l) => !seen.has(l.id) && l.text).slice(0, 16)) letters.set(`s${letters.size + 1}`, l); } catch (e) { trouble = `mail: ${e.message}`; }

  const names = new Map(), up = () => [...book.promises.values()].filter((p) => p.state === 'up'), key = (p) => { for (const [k, v] of names) if (v === p.id) return k; const k = `p${names.size + 1}`; names.set(k, p.id); return k; };
  const lawn = () => up().map((p) => `${key(p)}: ${p.who}, ${p.what}${p.due ? `, due ${spoken(dayOf(p.due, zone))}` : ''}. Air ${Math.round(airAt(p, now) * 100)} percent, ${stance(airAt(p, now))}.`).join('\n') || 'Nobody. An empty lawn.';
  const find = (k) => { const p = book.promises.get(names.get(k)); if (!p || p.state !== 'up') throw new Error(`there is no ${k} on the lawn`); return p; };
  const open = (k) => { const l = letters.get(k); if (!l) throw new Error(`there is no letter ${k}`); return l; };
  const proven = (quote, l) => { if (!stands(quote, l.text)) throw new Error('that sentence is not in the letter; copy it word for word'); return quote.trim().replace(/\s+/g, ' ').slice(0, 220); };

  const DO = {
    open_letter({ letter }) { const l = open(letter); l.open = true; step({ do: 'read', to: name(l.to), subject: l.subject }); return `To: ${name(l.to)}\nDate: ${spoken(dayOf(l.date, zone))}\nSubject: ${l.subject}\n\n${l.text}`; },
    hang_up(a) {
      const l = open(a.letter), quote = proven(a.quote, l), who = String(a.who ?? '').replace(/^(my|the) /i, '').trim().slice(0, 28), what = String(a.what ?? '').trim().replace(/[.!]+$/, '').slice(0, 90);
      if (!who || !what) throw new Error('who and what are needed');
      if (l.hung?.includes(flat(what)) || up().some((p) => flat(p.who) === flat(who) && (flat(p.what) === flat(what) || p.from?.id === l.id))) throw new Error(`${who} already stands there for that`);
      const day = whichDay(quote, dayOf(l.date, zone)) ?? whichDay(l.text, dayOf(l.date, zone)), says = line(a.line);
      const p = book.promise(who, what, { made: l.date, due: day ? evening(day, zone) : null, design: sewable({ ...sew(who, what), prop: a.prop, colour: a.colour, hat: a.hat }), line: says, from: { kind: 'letter', id: l.id, to: name(l.to), quote } });
      (l.hung ??= []).push(flat(what));
      step({ do: 'hung', id: p.id, who, what, quote, line: says });
      return `${key(p)}: ${who} is up.`;
    },
    give_air(a) {
      const p = find(a.promise), l = open(a.letter), quote = proven(a.quote, l), says = line(a.line);
      if (!(a.weight in WORTH)) throw new Error('weight must be small, big or done');
      if (l.date < p.made) throw new Error('that letter is older than the promise');
      if (l.paid?.includes(p.id)) throw new Error('that letter has already been counted for this promise');
      (l.paid ??= []).push(p.id);
      book.write('did', { id: p.id, said: quote, weight: a.weight, line: says, letter: l.id });
      step({ do: 'air', id: p.id, who: p.who, weight: a.weight, quote, line: says });
      return a.weight === 'done' ? `${p.who} is back in the box.` : `${p.who} is at ${Math.round(airAt(p, now) * 100)} percent.`;
    },
    say(a) { const p = find(a.promise), says = line(a.line); book.write('line', { id: p.id, line: says }); step({ do: 'said', id: p.id, who: p.who, line: says }); return 'Said.'; },
    pass_by(a) { const l = open(a.letter), quote = proven(a.quote, l), says = line(a.line); step({ do: 'passed', to: name(l.to), quote, line: says }); return 'Noted.'; },
    write_letter(a) {
      const p = find(a.promise), body = String(a.body ?? '').replace(/\s*[\u2013\u2014]\s*/g, ', ').trim();
      if (body.length < 20 || body.length > 900) throw new Error('two to four sentences are needed');
      if (/\[[^\]]+\]/.test(body)) throw new Error('no blanks in brackets');
      const made = invented(body, gary.about(p)); if (made) throw new Error(`nobody named a day, but the letter says "${made}"; leave it out`);
      book.write('letter', { id: p.id, about: 'next', subject: String(a.subject ?? '').slice(0, 60) || 'Still on my list', body });
      step({ do: 'wrote', id: p.id, who: p.who, subject: String(a.subject ?? '').slice(0, 60) });
      return 'The draft is with the owner.';
    },
    go_home(a) { end = line(a.line, 140); return 'Good.'; },
  };

  let by = 'model';
  try {
    const talk = [{ role: 'user', content: `Today is ${spoken(dayOf(now, zone))}.\n\nOn the lawn:\n${lawn()}\n\n${letters.size ? `Letters the owner has shown you since the last walk:\n${[...letters].map(([k, l]) => `${k}: to ${name(l.to)}, ${l.subject}`).join('\n')}` : 'No letters: the owner has shown you none since then.'}` }];
    for (let turn = 0, used = 0; turn < 22 && !end; turn++) {
      const { text, calls, raw } = await brain.say({ system: `${WHO}\n\n${JOB}`, messages: talk, tools: TOOLS, most: 900 });
      talk.push({ role: 'assistant', content: text, calls, raw });
      if (!calls.length) { if (turn > 1 || used > 3) break; talk.push({ role: 'user', content: 'Use the tools. Open the first letter, or go_home if there is nothing to do.' }); continue; }
      for (const c of calls) {
        let answer;
        if (++used > most) answer = 'Not done: it is late, go_home now.'; else try { if (!DO[c.name]) throw new Error(`there is no tool ${c.name}`); answer = DO[c.name](c.args ?? {}); } catch (e) { answer = `Not done: ${e.message}.`; }
        talk.push({ role: 'result', id: c.id, name: c.name, content: answer });
      }
    }
  } catch (e) { if (!e.quiet) { trouble = e.message; console.error(`The walk stopped: ${e.message}`); } if (!steps.length) by = 'heart'; }

  if (by === 'heart') heart({ DO, letters, up, key });
  // Whatever he skipped: whoever is low gets a line, and the lowest a letter
  const low = up().filter((p) => airAt(p, now) < 0.5).sort((a, b) => airAt(a, now) - airAt(b, now)), touched = new Set(steps.map((s) => s.id));
  for (const p of low.slice(0, 2)) if (!touched.has(p.id)) DO.say({ promise: key(p), line: byHeart(airAt(p, now) > 0.05 ? 'bowing' : 'flat', { who: p.who, days: Math.max(1, (now - (p.due ?? p.at)) / 864e5 - 3) }) });
  if (low[0] && !low[0].letter && !steps.some((s) => s.do === 'wrote')) { const l = await gary.letter(low[0], 'next'); DO.write_letter({ promise: key(low[0]), ...l }); }
  for (const l of letters.values()) seen.add(l.id);
  const hung = steps.filter((s) => s.do === 'hung').length, kept = steps.filter((s) => s.do === 'air' && s.weight === 'done').length;
  end ??= hung ? `${COUNT[hung] ?? hung} more on the lawn this morning.` : kept ? 'One less to walk around.' : 'Quiet out there.';
  step({ do: 'home', line: end });
  book.write('walk', { steps, by, letters: letters.size, trouble, read: [...letters.values()].map((l) => l.id) });
  return { steps, by, trouble };
}

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
// "Priya Nair" is Priya, but "Aunt Rosa" is not Aunt
const short = (who) => (/^(aunt|uncle|mrs?|ms|miss|dr|prof|professor|coach|grandma|grandpa|sister|brother|father)\b/i.test(who) ? who : who.split(' ')[0]);

export const name = (to) => (String(to).match(/^\s*"?([^"<]+?)"?\s*</)?.[1] ?? String(to).split('@')[0]).trim();

// Without a model: the same walk by rule of thumb. It finds the plain cases and leaves the rest alone.
function heart({ DO, letters, up, key }) {
  const attempt = (f) => { try { f(); return true; } catch { return false; } };
  for (const [k, l] of letters) {
    DO.open_letter({ letter: k });
    const told = l.to === 'Gary', who = name(l.to), p = up().find((x) => flat(who).includes(flat(x.who)) || flat(x.who).includes(flat(who)));
    for (const s of l.text.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter(Boolean)) {
      const m = s.match(/\bI(?:'|\u2019)?(?:ll| will| promise to) (?!be there|see|let you know|think|try)([a-z].{4,70}?)(?: while| before| until|, |[.!?]|$)/i);
      if (/\bwe should\b|\blet me think\b/i.test(s)) attempt(() => DO.pass_by({ letter: k, quote: s, line: byHeart('wind', { said: s }) }));
      else if (p && (/\b(attached|here (is|are)|sent|fixed|done|delivered|brought)\b/i.test(s))) attempt(() => DO.give_air({ promise: key(p), letter: k, quote: s, weight: 'done', line: byHeart('done', { who: p.who, said: s }) }));
      else if (p && ['small', 'big'].includes(weigh(s)) && /\bI (ordered|bought|booked|called|found|looked|wrote|asked)\b/i.test(s)) attempt(() => DO.give_air({ promise: key(p), letter: k, quote: s, weight: 'small', line: byHeart('small', { who: p.who, said: s }) }));
      else if (told) attempt(() => { const t = parse(s, dayOf(l.date, 'UTC')), d = sew(t.who, t.what); DO.hang_up({ letter: k, quote: s, who: t.who, what: t.what, prop: d.prop, colour: d.colour, hat: d.hat, line: byHeart('new', { who: t.who }) }); });
      else if (m) attempt(() => { const d = sew(who, m[1]); DO.hang_up({ letter: k, quote: s, who: who.length > 18 ? short(who) : who, what: m[1].replace(/\byour\b/g, 'their').replace(/\byou\b/g, 'them'), prop: d.prop, colour: d.colour, hat: d.hat, line: byHeart('new', { who: short(who) }) }); });
    }
  }
}
