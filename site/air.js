// How much air a promise has left. The server and the page both count with this file.
//
// A promise with a day loses air evenly until that day. On the day itself there is a third left: whoever you promised
// is bowing. Three days later it lies on its face. A promise without a day loses half its air every week.

export const DAY = 864e5, DUE = 0.35, AFTER = 3 * DAY, HALF = 7 * DAY;

export function airAt({ air, at, due, state }, now) {
  if (state === 'kept' || state === 'down') return 0;
  if (now <= at) return air;
  if (!due) return air * 2 ** (-(now - at) / HALF);
  let from = at, left = air;
  if (from < due) {
    const end = Math.min(air, DUE);
    if (now <= due) return air + (end - air) * ((now - from) / (due - from));
    from = due; left = end;
  }
  return Math.max(0, left - (DUE / AFTER) * (now - from));
}

// What a deed is worth. Talk is wind.
export const WORTH = { none: 0, wind: 0, small: 0.25, big: 0.5, done: 1 };
export const STROKES = { none: 0, wind: 0, small: 2, big: 3, done: 4 };

export const stance = (air) => (air > 0.7 ? 'standing' : air > 0.5 ? 'nodding' : air > 0.28 ? 'bowing' : air > 0.08 ? 'on their knees' : 'face-down');

// How many days somebody has been lying there
export function daysDown(p, now) {
  if (p.state !== 'up' || airAt(p, now) > 0.02) return 0;
  let lo = p.at, hi = now;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (airAt(p, mid) > 0.02) lo = mid; else hi = mid; }
  return (now - hi) / DAY;
}
