// Lines Gary knows by heart, for when no model is there. {who} is the name on the sign.

export const LINES = {
  new: ['Seven feet of {who}. Subtle.', '{who} it is. Stakes are in the box.', 'I’ll keep an eye on {who}. I keep an eye on everything.', 'Big thing to have on a lawn, a promise.', '{who}. In nylon. Your neighbors will love it. I’m your neighbors.'],
  none: ['So nothing, then.', 'I’ve heard the wind say more.', 'You came all the way out here to tell me that.'],
  wind: ['That’s not air. That’s wind.', 'Thinking about it weighs nothing. I checked.', 'Tomorrow’s a nice day. Always has been.', 'I had a boat like that. I was always going to sail it.'],
  small: ['It’s something.', 'Counts. Not much, but it counts.', 'Fine. Grab the pump.'],
  big: ['Now we’re talking.', 'That’s a real thing you did there.', 'Look at that. Knees and everything.'],
  done: ['Well. Look at you. Back in the box with {who}.', 'Kept. Write it on the box, or I will.', 'Didn’t think I’d see that. Glad I did.'],
  down: ['Hard letter. Good letter.', 'Told straight. {who} can work with that.', 'That’s how you do it. Short, and no weather report.'],
  gone: ['That was decent. Most people just let them lie there.', 'There. That’s the decent way down.', 'No shame in a plug.'],
  letter: ['Short is fine. Nobody ever complained a note was too short.', 'You had the hard part done when you opened this.', 'Send it before you make it better.'],
  bowing: ['{who} is bowing. That’s not politeness.', '{who}’s got a lean on. I’d look at that.'],
  flat: ['{who}’s been face-down for {days}. Just saying.', 'I stepped around {who} on the way to my mailbox.'],
  standing: ['{who} is fine. Leave {who} alone.', 'Good air in {who}.'],
};

export function byHeart(kind, { who = '', days = 1, turn = Math.random() } = {}) {
  const list = LINES[kind] ?? LINES.standing;
  return list[Math.floor(turn * list.length) % list.length].replaceAll('{who}', who).replaceAll('{days}', days < 1.5 ? 'a day' : `${Math.round(days)} days`);
}
