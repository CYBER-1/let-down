// Lines Gary knows by heart, for when no model is there. {who} is the name on the sign. A line with a pattern in front is
// for when that was said.

export const LINES = {
  new: ['Seven feet of {who}. Subtle.', '{who} it is. Stakes are in the box.', 'I’ll keep an eye on {who}. I keep an eye on everything.', 'Big thing to have on a lawn, a promise.', '{who}. In nylon. Your neighbors will love it. I’m your neighbors.'],
  none: ['So nothing, then.', 'I’ve heard the furnace say more.', 'You came all the way out here to tell me that.'],
  wind: [[/\btomorrow\b/i, 'Tomorrow’s not air. Tomorrow’s wind.'], [/\b(think|thinking|thought)\b/i, 'Thinking about it weighs nothing. I checked.'], [/\b(should|sometime|someday|one day)\b/i, 'I had a boat like that. I was always going to sail it.'], [/\b(soon|weekend|next (week|month|year))\b/i, 'Next week’s a nice place. I know people who live there.'], [/\b(busy|crazy|swamped|work)\b/i, 'Busy. I’ve got a mug and a fence, so I can’t say.'], 'That’s not air. That’s wind.', 'I felt a draft. That was it.'],
  small: [[/\$|\b(dollars?|bucks|bought|ordered|paid)\b/i, 'Money’s gone, so it’s real. Grab the pump.'], [/\b(called|phoned|rang|voicemail)\b/i, 'One phone call. I’ve seen that hold up a whole lawn.'], 'Counts. Not much, but it counts.', 'It’s something. Grab the pump.'],
  big: ['Look at that. Knees and everything.', 'Now we’re talking.', 'That’s a real thing you did there.'],
  done: ['Kept. Write it on the box, or I will.', 'Didn’t think I’d see that. Glad I did.', 'Well. Look at you. Back in the box with {who}.'],
  down: ['Hard letter. Good letter.', 'Told straight. {who} can work with that.', 'That’s how you do it. Short, and no weather report.'],
  gone: ['That was decent. Most people just let them lie there.', 'There. That’s the decent way down.', 'No shame in a plug.'],
  letter: ['Short is fine. Nobody ever complained a note was too short.', 'You had the hard part done when you opened this.', 'Send it before you make it better.'],
  bowing: ['{who} is bowing. That’s not politeness.', '{who}’s got a lean on. I’d look at that.'],
  flat: ['{who}’s been face-down for {days}. Just saying.', 'I stepped around {who} on the way to my mailbox.'],
  standing: ['{who} is fine. Leave {who} alone.', 'Good air in {who}.'],
};

// He goes round his lines and doesn't say one twice in a row. `turns.first` is where he begins
export const turns = { first: () => Math.floor(Math.random() * 60), at: new Map() };

export function byHeart(kind, { who = '', days = 1, said = '' } = {}) {
  const list = LINES[kind] ?? LINES.standing, fit = said && list.find((x) => Array.isArray(x) && x[0].test(said)), any = list.filter((x) => !Array.isArray(x));
  const n = turns.at.has(kind) ? turns.at.get(kind) + 1 : turns.first(); if (!fit) turns.at.set(kind, n);
  return (fit ? fit[1] : any[n % any.length]).replaceAll('{who}', who).replaceAll('{days}', days < 1.5 ? 'a day' : `${Math.round(days)} days`);
}
