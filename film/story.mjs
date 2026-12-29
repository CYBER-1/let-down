// The film of the lawn, second by second. `ACTS` is what the hand on the screen does and when; everything else is the
// page itself. `ANSWERS` is what the model says when the page asks it: answers it gave before, kept in answers.json, so
// that every piece of the film is drawn from the same evening.

import { readFileSync } from 'node:fs';

export const LONG = 90;
export const EVENING = Date.parse('2026-12-30T02:12:00Z'), MORNING = Date.parse('2026-12-30T15:00:00Z'); // Tuesday 6:12 pm and Wednesday 7 am in California

const said = JSON.parse(readFileSync(new URL('./answers.json', import.meta.url), 'utf8'));

// The model's place in the film: finds the answer by what it was asked
export function answer({ messages, tools }) {
  const ask = String(messages.at(-1).content);
  if (tools) { const turn = messages.filter((m) => m.role === 'assistant').length; return said.walk[turn] ?? [['go_home', { line: said.home }]]; }
  if (ask.includes('Sew the inflatable')) return JSON.stringify(said.lucia);
  if (ask.includes('Weigh it')) return JSON.stringify(ask.includes('Bought the roller') ? said.small : said.wind);
  return JSON.stringify(ask.includes('will not keep') ? said.tom : said.dad);
}

// [second, what, …]. who: a name on the lawn. button: words on a button in the open box
export const ACTS = [
  [0, 'eye', { x: 0.4, y: 0.5, z: 7.2, tx: 0.2, ty: 1.15, tz: 0, fov: 0.6 }], [0, 'bare', true],
  [0.9, 'lights'], [1.6, 'stroll', 0],
  [3.9, 'label', 'Everybody you promised something stands on your lawn.', 4.1],
  [8.4, 'bare', false], [8.7, 'say', 'Evening. That’s Sam’s lawn. Everybody Sam ever said “I will” to.', 5.2],
  [13.4, 'sign', 'Dad'], [18.4, 'button', 'I did something'], [19.4, 'type', '#did', 'I’ll get to it tomorrow.'], [21.6, 'button', 'Tell Gary'],
  [25.4, 'button', 'I did something else'], [26.4, 'type', '#did', 'Bought the roller. Seven dollars.'], [29.1, 'button', 'Tell Gary'],
  [31.5, 'press', '.step'], [32.5, 'press', '.step'], [32.9, 'label', 'Only what you really did puts air back.', 3.4],
  [36.4, 'press', '#box .shut'], [37.3, 'type', '#promise', 'Lucia I’d build her a shelf by Saturday'], [40.2, 'press', '#told button'],
  [46.6, 'morning'], [46.7, 'press', '#to-board'], [47.5, 'press', '#board .go'], [48.1, 'label', 'Every morning he reads the mail you sent.', 4.2],
  [65.2, 'press', '#board .shut'], [66.0, 'sign', 'Tom'], [67.4, 'button', 'Let them down gently'], [68.4, 'type', '#why', 'My back is out. My cousin Luis has a truck.'], [71.3, 'button', 'Write it'],
  [75.6, 'button', 'I’ve told them'], [77.0, 'press', '.pull'],
  [83.3, 'press', '#box .shut'], [84.6, 'bare', true], [85.4, 'dark'], [86.0, 'end'],
];
