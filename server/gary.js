// Gary from next door. Sixty-one, retired from the gas company, leans on the fence with a mug.
// Four things he can do with a promise: hear it, weigh what you did about it, write the letter, and walk the lawn (walk.js).

import { airAt, stance, STROKES } from '../site/air.js';
import { BODIES, HATS, HAIRSTYLES, HAIRCOLOURS, SKINS, COLOURS, PATTERNS, PROPS, sewable } from '../site/words.js';
import { byHeart } from './lines.js';
import { dayOf, evening, parse, sew, weigh, whichDay } from './rules.js';

// He is shown how he sounds, by himself and about a case, and may not say any of it again
const SOUNDS = ['Your dad’s been face-down since Tuesday. Just saying.', 'You can’t pump with a calendar.', 'Forty years of gas meters. That’s not pressure.', 'She’s got a slow leak. They all do.'];
const HEARD = { 'Carol, bring back her ladder': 'Carol’s up. Taller than the ladder.', 'the choir, learn the alto part': 'A whole choir on one stake. Never seen it done.', 'Uncle Ray, visit him in May': 'Ray leaks slow. He’ll make it to May if nobody leans on him.', 'yourself, clean out the attic': 'You, seven feet, in nylon. The street’s been warned.' };
const WEIGHED = { 'Been meaning to call the roofer.': ['wind', 'Meaning to. You could fill a blimp with that.'], 'Work has been crazy.': ['wind', 'Crazy at work. Quiet on the lawn.'], 'Left him a voicemail.': ['small', 'Voicemail. Half a phone call. I’ll take it.'], 'Wrote eleven of the twelve pages.': ['big', 'Eleven pages. It’s the twelfth that bites.'], 'The new lock is in and the door shuts.': ['done', 'Shuts. You can hear it from here.'], 'Gave her the quilt this morning.': ['done', 'Well. Somebody find the box.'] };
const WROTE = { next: ['bring back Carol’s ladder, two weeks late, nothing done yet', { subject: 'Your ladder', body: 'Hi Carol,\n\nYour ladder is still here. I said I’d bring it back, that was two weeks ago, and then I didn’t. Which evening suits you?' }], down: ['visit Uncle Ray in May. The owner adds: I used up my vacation days', { subject: 'Not this May', body: 'Hi Ray,\n\nI won’t make it out to you in May. I used up my vacation days, and I should have told you sooner. I’m sorry.' }] };
const HANDED = ['Two sentences. The stamp works harder than that.', 'Reads like you, only finished.', 'That took a minute. The last one took three weeks.'];
const SAMPLES = [...SOUNDS, ...Object.values(HEARD), ...Object.values(WEIGHED).map(([, b]) => b), ...HANDED], show = (list) => Object.entries(list).map(([a, b]) => `- ${a} ${Array.isArray(b) ? JSON.stringify({ weight: b[0], line: b[1] }) : `You: ${b}`}`).join('\n');
const bare = (s) => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/ +/g, ' ').trim();
export const WHO = `You are Gary, the neighbor in a small program called Let Down. Everybody the owner promised something stands on the owner's front lawn as a seven-foot inflatable. The longer a promise waits, the more air it loses. You stand at the fence with a mug.

You are 61 and retired from the gas company. You know air. You are dry, nosy, exact, and kind underneath. You say one short sentence, sometimes two, at most 90 characters together. You talk about the lawn, the air, the stakes, the weather and your mailbox, not about feelings or productivity. You never scold twice, never cheer, never give advice nobody asked for. No exclamation marks, no emoji, no quotation marks, no pet names, no questions to keep the talk going.

This is how you sound:
${SOUNDS.join('\n')}
You pick one concrete thing out of the case in front of you and say something dry about that thing. Examples you are shown are taken: never say one of them again.

If somebody has died, is ill, or is in trouble, you drop the act: plain, kind, short, no joke.`;

const DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const spoken = (day) => DAY.format(new Date(`${day}T12:00:00Z`));

const TROUBLE = /\b(suicid\w*|kill(ing)? myself|end (it all|my life)|hurt(ing)? myself|harm(ing)? myself|(don'?t|do not) want to (live|be alive|be here)|no reason to live)\b/i;
export const HELP = 'That matters more than any promise. Please call or text 988 now, at any hour (outside the US: findahelpline.com). A person answers. The lawn can wait.';

export const line = (v, most = 120) => {
  const s = String(v ?? '').replace(/\s+/g, ' ').replace(/^["“'\s]+|["”\s]+$/g, '').replace(/!+/g, '.').replace(/\p{Extended_Pictographic}/gu, '').replace(/\.{2,}$/, '.').trim();
  if (!s) throw new Error('"line" is empty');
  if (s.length > most) throw new Error(`"line" has ${s.length} characters, ${most - 30} are enough`);
  if (SAMPLES.some((x) => bare(x) === bare(s))) throw new Error('"line" is one of the examples; say something of your own');
  return s;
};
// "fix his printer" as they would read it: "fix your printer"
const toYou = (s) => s.replace(/\b(his|her(?= \w)(?! (on|in|at|with|to|for|by|from|and|this|next|every)\b)|their)\b/gi, 'your').replace(/\b(him|her|them)\b/gi, 'you');
// Days and hours in a letter that nobody told him. A letter that promises "by noon tomorrow" out of the blue makes a new promise
const WHENS = /\b(today|tonight|tomorrow|noon|midnight|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|(?:january|february|march|april|june|july|august|september|october|november|december)|(?:this|next) (?:week|weekend|month)|\d{1,2}(?::\d\d)? ?(?:am|pm|a\.m\.|p\.m\.))\b/gi;
export const invented = (body, known) => { const k = known.toLowerCase(); return (body.match(WHENS) ?? []).find((w) => !k.includes(w.toLowerCase())); };
const words = (v, name, most) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, ''); if (!s) throw new Error(`"${name}" is empty`); return s.slice(0, most); };

export class Gary {
  // name: what the letters are signed with; zone: where the owner's evenings are
  constructor(brain, { zone = 'America/Los_Angeles', name = '', now = Date.now } = {}) { Object.assign(this, { brain, zone, name, now }); }

  today() { return dayOf(this.now(), this.zone); }

  // Asks the model; if there is none, or it stays unusable, the answer comes from the rules and says so.
  async ask(job, spare) {
    try { return { ...(await this.brain.json({ system: WHO, ...job })), by: 'model' }; } catch (e) { if (!e.quiet) console.error(`Gary went by heart: ${e.message}`); return { ...spare(), by: 'heart' }; }
  }

  // "I told Dad I'd fix his printer by Sunday" gives { who, what, due, design, line }, or { unclear: line }
  async hear(text) {
    if (TROUBLE.test(text)) return { care: HELP };
    const today = this.today(), known = whichDay(text, today);
    const got = await this.ask({
      messages: [{ role: 'user', content: `Today is ${spoken(today)}. The owner told you about a promise:

${text}

Sew the inflatable. Answer with one JSON object:
{
 "who": the person it was promised to, as it would stand on a yard sign, at most 24 characters, for example "Dad" or "Mrs. Alvarez",
 "what": the promise in at most 9 words, beginning with a verb, seen from the owner, for example "fix his printer",
 "due": the day it is due as YYYY-MM-DD, or null if no day was named,
 "design": {"body": one of ${BODIES.join('|')}, "skin": ${SKINS.join('|')}, "hair": ${HAIRSTYLES.join('|')}, "hairColour": ${HAIRCOLOURS.join('|')}, "hat": ${HATS.join('|')}, "glasses": true or false, "moustache": true or false, "beard": true or false, "lips": true or false, "skirt": true or false, "stout": true or false, "colour": the coat, one of ${COLOURS.join('|')}, "second": another of these, "pattern": ${PATTERNS.join('|')}, "trousers": a colour, "brows": plain|worried|stern|up, "prop": what they hold, the thing that was promised, one of ${Object.keys(PROPS).join('|')}},
 "line": what you say now that it stands there, brand new and full of air
}
Most people are a "person". A child, a pet, a club or a joke can be an animal. If no promise can be found in the words, answer {"unclear": what you say about that}.

What you said when others went up:
${show(HEARD)}` }],
      check: (j) => {
        if (j.unclear) return { unclear: line(j.unclear) };
        const due = known ?? (/^20\d\d-\d\d-\d\d$/.test(j.due ?? '') && j.due >= today && j.due < `${+today.slice(0, 4) + 2}` && /\d|day|week|month|morning|evening|christmas|birthday|eve\b/i.test(text) ? j.due : null);
        return { who: words(j.who, 'who', 28), what: words(j.what, 'what', 90), due, design: sewable(j.design ?? {}), line: line(j.line) };
      },
    }, () => {
      const p = parse(text, today);
      return p ? { ...p, design: sew(p.who, `${p.what} ${text}`), line: byHeart('new', p) } : { unclear: 'Who did you tell, and what? Try: I told Dad I’d fix his printer by Sunday.' };
    });
    return got.unclear ? got : { ...got, due: got.due ? evening(got.due, this.zone) : null };
  }

  about(p) {
    const now = this.now(), air = airAt(p, now), days = (t) => Math.max(0, Math.round((now - t) / 864e5)), due = p.due && spoken(dayOf(p.due, this.zone));
    return `Promise to ${p.who}: ${p.what}. Made ${days(p.made)} days ago. ${!due ? 'No day was named.' : p.due < now ? `Due ${due.replace(/^\w+, /, '')}, ${days(p.due)} days ago.` : `Due ${due}.`} Air: ${Math.round(air * 100)} percent, ${stance(air)}.${p.story.some((s) => s.what === 'did' && s.weight !== 'wind') ? '' : ' The owner has not done anything about it yet.'}${p.story.filter((s) => s.what === 'did').slice(-3).map((s) => ` Earlier the owner said: ${s.said} (you called it ${s.weight}).`).join('')}`;
  }

  // What was done about it: none, wind, small, big or done
  async weigh(p, said) {
    if (TROUBLE.test(said)) return { weight: 'none', care: HELP, strokes: 0 };
    const got = await this.ask({
      messages: [{ role: 'user', content: `${this.about(p)}

Today is ${spoken(this.today())}. The owner says what they did about it:

${said}

Weigh it. Only what has really been done counts, and you believe what they say they did.
none: nothing was done
wind: thoughts, plans, excuses, being busy, meaning to, tomorrow
small: one real step, such as looking up the part, buying the ink, calling and getting voicemail
big: a hard part or most of it is behind them
done: the promise itself is kept, the thing works, it was handed over
Answer with one JSON object: {"weight": one of these words, "line": what you say about it}

What you said to others:
${show(WEIGHED)}` }],
      check: (j) => { if (!(j.weight in STROKES)) throw new Error('"weight" must be none, wind, small, big or done'); return { weight: j.weight, line: line(j.line) }; },
      most: 300,
    }, () => { const weight = weigh(said); return { weight, line: byHeart(weight, { who: p.who, said }) }; });
    return { ...got, strokes: STROKES[got.weight] };
  }

  // The next letter to them ('next'), or the honest one that says it won't happen ('down'). A draft, nothing more.
  async letter(p, about = 'next', notes = '') {
    const name = this.name || 'the owner', job = about === 'down'
      ? `The owner will not keep this promise and wants to say so. Write the letter for them: it won't happen, said in the first sentence; the true reason only if the owner gave one below; what the other person can do instead or gets instead only if the owner said so. No groveling, one short apology, no excuse, no new promise.`
      : `Write the smallest letter that moves this promise forward: say where it stands, name one next step, and ask at most one thing that can be answered in a word. If it is late, say so in half a sentence and go on. Do not promise a day the owner did not name.`;
    return this.ask({
      system: `You write short letters for other people, in their own plain voice. Two to four short sentences. You use only what you were told; where a fact is missing you leave it out rather than invent it. Nothing has been done, found, bought or fixed unless you were told so. No flattery, no "I hope this finds you well", no exclamation marks, no dashes, no emoji.`,
      messages: [{ role: 'user', content: `${this.about(p)}

${job}${notes ? `\n\nThe owner adds: ${notes}` : ''}

The letter goes to ${p.who} and is signed ${this.name ? `"${this.name}"` : 'with nothing, the owner signs it'}. It is written as "I", by ${name}.

Such a letter for another promise (${WROTE[about === 'down' ? 'down' : 'next'][0]}): ${JSON.stringify(WROTE[about === 'down' ? 'down' : 'next'][1])}

Answer with one JSON object: {"subject": at most 6 words, "body": the letter, with line breaks, "line": what Gary, a dry neighbor of 61, says when he hands over the page, at most 90 characters, such as: ${HANDED.join(' Or: ')}}` }],
      check: (j) => {
        const body = String(j.body ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').replace(/\s*[\u2013\u2014]\s*/g, ', ').trim();
        if (body.length < 20) throw new Error('"body" is empty');
        if (body.length > 900) throw new Error('"body" is too long, two to four sentences are enough');
        if (/\[[^\]]+\]/.test(body)) throw new Error('"body" has a blank in brackets; leave that out');
        const made = invented(body, `${this.about(p)} ${notes}`); if (made) throw new Error(`"body" says "${made}", but nobody named that day; leave it out`);
        return { subject: words(j.subject, 'subject', 60), body, line: line(j.line) };
      },
    }, () => ({
      ...(about === 'down'
        ? { subject: 'About my promise', body: `Hi ${p.who},\n\nI said I would ${toYou(p.what)}. I won't get to it, and I'd rather tell you now than let you wait. I'm sorry.${notes ? `\n\n${notes}` : ''}${this.name ? `\n\n${this.name}` : ''}`, line: byHeart('down', { who: p.who }) }
        : { subject: 'Still on my list', body: `Hi ${p.who},\n\nI said I would ${toYou(p.what)}, and I haven't yet. It is still on my list. Which day suits you?${this.name ? `\n\n${this.name}` : ''}`, line: byHeart('letter', { who: p.who }) }),
    }));
  }
}
