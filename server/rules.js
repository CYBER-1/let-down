// What Gary understands without a model: enough to hang a lawn on. Used when no model is connected, when the model is
// away, and to check what the model says about days.

import { PROPS, COLOURS, PATTERNS, SKINS, HAIRCOLOURS, sewable } from '../site/words.js';

const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, 'a couple of': 2 };

// Days are counted in the owner's time zone. A day is written as 2026-12-31.
export const dayOf = (t, zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
export const plus = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (day) => new Date(`${day}T12:00:00Z`).getUTCDay();

// Eight in the evening of that day, where the owner lives
export function evening(day, zone) {
  const guess = Date.parse(`${day}T20:00:00Z`), there = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(guess).reduce((o, p) => ({ ...o, [p.type]: +p.value }), {});
  return guess - (Date.UTC(there.year, there.month - 1, there.day, there.hour, there.minute) - guess);
}

export function whichDay(text, today) {
  const s = ` ${text.toLowerCase()} `, now = weekday(today);
  let m;
  if (/\b(today|tonight|this evening)\b/.test(s)) return today;
  if (/\bday after tomorrow\b/.test(s)) return plus(today, 2);
  if (/\btomorrow\b/.test(s)) return plus(today, 1);
  if ((m = s.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/))) return m[0];
  if ((m = s.match(new RegExp(`\\b(${MONTHS.map((x) => `${x}|${x.slice(0, 3)}`).join('|')})\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`)))) {
    const month = MONTHS.findIndex((x) => x.startsWith(m[1].slice(0, 3))), year = +today.slice(0, 4), day = (y) => `${y}-${String(month + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    return day(year) < today ? day(year + 1) : day(year);
  }
  if ((m = s.match(/\bin (a couple of|an?|one|two|three|four|five|six|\d+) (day|week|month)s?\b/))) return plus(today, (NUMBERS[m[1]] ?? +m[1]) * { day: 1, week: 7, month: 30 }[m[2]]);
  if ((m = s.match(new RegExp(`\\b(next |this )?(${WEEK.map((x) => `${x}|${x.slice(0, 3)}`).join('|')})\\b`)))) { const d = (WEEK.findIndex((x) => x.startsWith(m[2])) - now + 7) % 7 || 7; return plus(today, m[1] === 'next ' && d < 4 ? d + 7 : d); }
  if (/\bnext weekend\b/.test(s)) return plus(today, ((6 - now + 7) % 7) + 7);
  if (/\bweekend\b/.test(s)) return plus(today, (6 - now + 7) % 7 || 7);
  if (/\bnext week\b/.test(s)) return plus(today, ((5 - now + 7) % 7) + 7);
  if (/\b(this|the end of the) week\b/.test(s)) return plus(today, (5 - now + 7) % 7);
  if (/\bnext month\b/.test(s)) return plus(today, 30);
  if (/\bend of the month\b/.test(s)) return plus(`${plus(`${today.slice(0, 7)}-28`, 5).slice(0, 7)}-01`, -1);
  if (/\b(end of the year|new year'?s eve)\b/.test(s)) return `${today.slice(0, 4)}-12-31`;
  if (/\bchristmas\b/.test(s)) return `${+today.slice(0, 4) + (today.slice(5) > '12-25' ? 1 : 0)}-12-25`;
  return null;
}

// The day at the end of a promise, which goes on the calendar and not on the sign
const WHEN = new RegExp(`,? ?\\b(?:(?:by|before|on|until|at|over) )?(?:the |this |next |the end of the |the end of |end of )*(?:today|tonight|tomorrow(?: night| morning)?|this evening|week|weekend|month|new year(?:'s)?(?: day| eve)?|christmas|(?:${WEEK.map((x) => `${x}s?|${x.slice(0, 3)}`).join('|')})(?: (?:night|morning|evening|afternoon))?|(?:${MONTHS.map((x) => `${x}|${x.slice(0, 3)}`).join('|')})\\.? \\d{1,2}(?:st|nd|rd|th)?|20\\d\\d-\\d\\d-\\d\\d|in (?:a couple of|an?|\\w+) (?:day|week|month)s?)$`, 'i');

const seed = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const KIN = [
  [/\b(dad|father|papa|pop)\b/, { hair: 'short', hairColour: 'grey', moustache: true, glasses: true, colour: 'red', pattern: 'plaid', hat: 'santa' }],
  [/\b(mom|mum|mother|mama)\b/, { hair: 'curly', hairColour: 'brown', lips: true, colour: 'purple', pattern: 'dots', second: 'yellow' }],
  [/\b(grandma|granny|nana|grandmother)\b/, { hair: 'bun', hairColour: 'white', glasses: true, lips: true, colour: 'pink', pattern: 'hearts', skirt: true, stout: true }],
  [/\b(grandpa|granddad|grandfather)\b/, { hair: 'bald', hairColour: 'white', beard: true, colour: 'green', pattern: 'plaid', stout: true, brows: 'up' }],
  [/\b(boss|manager|professor|teacher)\b/, { hair: 'short', glasses: true, colour: 'navy', pattern: 'plain', hat: 'tophat', brows: 'stern' }],
  [/\b(kid|kids|son|daughter|niece|nephew)\b/, { hair: 'pigtails', colour: 'yellow', pattern: 'stripes', second: 'orange', hat: 'beanie' }],
];

export function sew(who, what) {
  const h = seed(who.toLowerCase()), of = (list, shift) => list[(h >>> shift) % list.length], words = what.toLowerCase().match(/[a-z-]+/g) ?? [];
  const prop = Object.entries(PROPS).map(([k, v]) => [k, words.findIndex((w) => v.split(' ').includes(w))]).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1]).at(-1)?.[0] ?? 'parcel';
  const kin = KIN.find(([r]) => r.test(who.toLowerCase()))?.[1];
  return sewable({ body: kin ? 'person' : of(['person', 'penguin', 'person', 'bear', 'snowman', 'person', 'reindeer', 'gingerbread'], 3), skin: of(SKINS, 5), hair: of(['short', 'curly', 'long', 'bob', 'bun', 'bald'], 8), hairColour: of(HAIRCOLOURS, 11), colour: of(COLOURS.slice(0, 15), 14), second: of(['white', 'yellow', 'sky', 'cream'], 18), pattern: of(PATTERNS, 20), hat: of(['none', 'santa', 'beanie', 'earmuffs', 'elf', 'party', 'none'], 23), glasses: (h >>> 26) % 3 === 0, prop, ...kin });
}

// "I told Dad I'd fix his printer by Sunday"
export function parse(text, today) {
  const clean = text.replace(/\s+/g, ' ').replace(/[’]/g, "'").trim();
  let who, what, m;
  if ((m = clean.match(/^(?:i )?(?:told|promised|said to|swore to) (.+?),? (?:that )?(?:i'd|i would|i'll|i will|to) (.+)$/i))) [, who, what] = m;
  else if ((m = clean.match(/^(.+?): (.+)$/))) [, who, what] = m;
  else if ((m = clean.match(/^(?:i(?:'ll| will| have to| need to| must| should|'d) )?(call|write|text|visit|pay|meet|help|email|see|thank|pick up) (?!it|the |a )([\w'. ]+?)( .+|$)/i))) { what = clean.replace(/^i(?:'ll| will| have to| need to| must| should|'d) /i, ''); who = `${m[2]}${m[3]}`.match(/^(?:my |our )?(?:[A-Z][\w'.]*(?: [A-Z][\w'.]*)*|\w+)/)?.[0] ?? m[2]; }
  if (!who || !what) return null;
  what = what.replace(/[.!]+$/, '').replace(WHEN, '').replace(WHEN, '').trim();
  who = who.replace(/^(my|our|the) /i, '').trim();
  return { who: who.slice(0, 1).toUpperCase() + who.slice(1, 28), what: (what || clean).slice(0, 90), due: whichDay(clean, today) };
}

export function weigh(said) {
  const s = said.toLowerCase().replace(/’/g, "'");
  if (/\b(done|did it|finished|fixed it|sent it|delivered|returned|gave (it|them|him|her) (back|to)|took (it|them) (back|over)|(it's|it is|they're|they are) (back|there|home)|paid|kept|all of it|it's over|completed)\b/.test(s) && !/\b(not|almost|nearly|half|haven't|didn't)\b/.test(s)) return 'done';
  if (/\b(will|going to|gonna|tomorrow|plan|planning|thought|thinking|meant to|want to|soon|busy|forgot|maybe|haven't|didn't|nothing)\b/.test(s)) return /\b(forgot|haven't|didn't|nothing)\b/.test(s) ? 'none' : 'wind';
  if (/\b(half|most|nearly|almost|drove|built|wrote|spent)\b/.test(s)) return 'big';
  return s.trim().split(/\s+/).length > 2 ? 'small' : 'none';
}
