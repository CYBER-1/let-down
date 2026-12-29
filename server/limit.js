// Visitors use the owner's credit, so there is a purse: so much for one visitor, so much for all of them in a day.
// When it is empty, Gary goes on by heart (lines.js, rules.js). The owner's own lawn never runs dry.

export class Purse {
  constructor({ each = +(process.env.LETDOWN_EACH ?? 60), day = +(process.env.LETDOWN_DAY ?? 1500), now = Date.now } = {}) { Object.assign(this, { each, day, now, spent: 0, who: new Map(), date: null }); }
  take(who) {
    const date = Math.floor(this.now() / 864e5);
    if (date !== this.date) { this.date = date; this.spent = 0; this.who.clear(); }
    const mine = this.who.get(who) ?? 0;
    if (mine >= this.each || this.spent >= this.day) return false;
    this.who.set(who, mine + 1); this.spent++;
    return true;
  }
}

// The same model, behind the purse
export const paid = (brain, purse, who) => {
  const pay = () => { if (!purse.take(who)) throw Object.assign(new Error('the purse is empty'), { quiet: true }); };
  return { say: (a) => { pay(); return brain.say(a); }, json: (a) => { pay(); return brain.json(a); }, line: () => brain.line() };
};
