// The film of the lawn, second by second. `ACTS` is what the hand on the screen does and when; everything else is the
// page itself, with the sample lawn everybody gets, and Gary without a model, by heart.

export const LONG = 94;
export const EVENING = Date.parse('2026-12-30T02:12:00Z'), MORNING = Date.parse('2026-12-30T15:00:00Z'); // Tuesday 6:12 pm and Wednesday 7 am in California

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
  [46.6, 'morning'], [46.7, 'press', '#to-board'], [47.5, 'press', '#board .go'], [48.1, 'label', 'Every morning he reads the mail you copied him on.', 4.2],
  // The walk is longer than this. Two pieces of it are left out: Dad's roller again, and a pie for Aunt Rosa
  [53.9, 'skip', 6.6], [64.2, 'skip', 6.7],
  [68.9, 'press', '#board .shut'], [69.7, 'sign', 'Tom'], [71.1, 'button', 'Let them down gently'], [72.1, 'type', '#why', 'My back is out. My cousin Luis has a truck.'], [75.0, 'button', 'Write it'],
  [75.9, 'label', 'He writes the letter. Only you can send it.', 3.1],
  [79.3, 'button', 'I’ve told them'], [80.7, 'press', '.pull'],
  [87.0, 'press', '#box .shut'], [88.3, 'bare', true], [89.1, 'dark'], [89.7, 'end'],
];
