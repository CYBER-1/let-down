// The lawn a visitor gets: Sam's. The people, the promises and the letters are made up, and the page says so.

import { Book, id } from './book.js';
import { dayOf, evening, plus, weekday } from './rules.js';

const DAY = 864e5;

export function sampleBook(now, zone) {
  const book = new Book(null, now), t = now(), today = dayOf(t, zone), saturday = plus(today, (6 - weekday(today) + 7) % 7 || 7), eve = (d) => evening(d, zone);
  const put = (who, what, made, due, air, design, line, did = []) => {
    const key = id(), at = t - made * DAY;
    book.read({ t: at, kind: 'promise', id: key, who, what, due, design, line, from: { kind: 'told' } });
    for (const [ago, said, weight, says] of did) book.read({ t: t - ago * DAY, kind: 'did', id: key, said, weight, line: says });
    const p = book.promises.get(key);
    if (air !== null) Object.assign(p, { air, at: t - 3600e3 });
    return p;
  };
  put('Dad', 'fix his printer', 12, eve(plus(today, -3)), 0.05, { body: 'person', skin: 'light', hair: 'short', hairColour: 'grey', moustache: true, glasses: true, colour: 'red', pattern: 'plaid', second: 'white', hat: 'santa', trousers: 'navy', prop: 'printer' }, 'Your dad’s been face-down since the weekend. Just saying.', [[6, 'I looked at the printer on the phone with him', 'wind', 'Looking’s free. So is wind.']]);
  put('Mrs. Alvarez', 'bring back her casserole dish', 9, null, 0.4, { body: 'person', skin: 'tan', hair: 'curly', hairColour: 'black', lips: true, colour: 'purple', pattern: 'dots', second: 'yellow', hat: 'none', skirt: true, stout: true, trousers: 'purple', brows: 'worried', prop: 'casserole' }, 'She’s bowing. That’s not politeness.');
  put('Ms. Okafor', 'send her the slides', 5, eve(plus(today, 1)), 0.58, { body: 'person', skin: 'dark', hair: 'bun', hairColour: 'black', glasses: true, lips: true, colour: 'teal', pattern: 'zigzag', second: 'cream', hat: 'none', trousers: 'black', brows: 'stern', prop: 'laptop' }, 'Nodding off a little. The boss. In front of everybody.');
  put('Tom', 'help him move the couch', 3, eve(saturday), 0.74, { body: 'bear', colour: 'orange', second: 'navy', pattern: 'stripes', hat: 'beanie', trousers: 'navy', prop: 'couch' }, 'Couch weighs more than Tom. Bring somebody.');
  put('Nina', 'build a snow fort with her', 1, eve(plus(saturday, 1)), 0.96, { body: 'penguin', colour: 'pink', second: 'yellow', pattern: 'hearts', hat: 'earmuffs', prop: 'shovel' }, 'Seven years old. They remember everything.');
  put('Grandma', 'call her on a Sunday', 20, null, 0.24, { body: 'person', skin: 'pale', hair: 'curly', hairColour: 'white', glasses: true, lips: true, colour: 'green', pattern: 'snowflakes', second: 'red', hat: 'none', skirt: true, stout: true, trousers: 'green', prop: 'phone' }, 'It’s a phone. It’s in your pocket. I can see it from here.');
  const lena = put('Lena', 'write her recommendation letter', 26, eve(plus(today, -5)), null, { body: 'reindeer', colour: 'sky', second: 'white', pattern: 'snowflakes', hat: 'graduate', prop: 'letter' }, '', [[12, 'Wrote half of it', 'big', 'Half a letter’s heavier than none.']]);
  book.read({ t: t - 6 * DAY, kind: 'did', id: lena.id, said: 'Sent it. She got the place.', weight: 'done', line: 'Well. Look at you. Back in the box with Lena.' });
  const coach = put('Coach Ruiz', 'bring back the soccer balls', 40, null, null, { body: 'snowman', colour: 'blue', second: 'yellow', pattern: 'stripes', hat: 'cap', prop: 'ball' }, '');
  book.read({ t: t - 17 * DAY, kind: 'did', id: coach.id, said: 'All nine are back in the shed', weight: 'done', line: 'Nine balls. I counted when they left, too.' });
  for (const [who, what, made, over, said, line, design] of [
    ['Ben', 'give back his ladder', 58, 24, 'Walked it over. He’d bought a new one.', 'So now he’s got two. That’s what interest looks like.', { body: 'person', skin: 'light', hair: 'short', hairColour: 'red', beard: true, colour: 'navy', pattern: 'plaid', second: 'orange', hat: 'beanie', trousers: 'brown', brows: 'plain', prop: 'ladder' }],
    ['Mom', 'drive her to the eye doctor', 33, 29, 'Drove her. We had pancakes after.', 'Good. Now she can see who drove.', { body: 'person', skin: 'light', hair: 'bob', hairColour: 'brown', glasses: true, lips: true, colour: 'hotpink', pattern: 'hearts', second: 'cream', hat: 'none', skirt: true, trousers: 'hotpink', prop: 'car' }],
    ['Lucia', 'fix the bell on her bike', 71, 63, 'New bell. It’s loud.', 'I’m aware.', { body: 'penguin', colour: 'mint', second: 'orange', pattern: 'stripes', hat: 'party', prop: 'bicycle' }],
    ['Mr. Petrov', 'read his book of poems', 120, 88, 'Read all of it. Wrote him about the one with the plum tree.', 'I’ve got nothing funny to say about that one.', { body: 'person', skin: 'pale', hair: 'bald', hairColour: 'grey', beard: true, moustache: true, glasses: true, stout: true, colour: 'darkgreen', pattern: 'zigzag', second: 'gold', hat: 'none', trousers: 'brown', brows: 'plain', prop: 'book' }],
    ['Jo', 'come to the recital', 97, 91, 'Third row. She saw me.', 'They always look for who came.', { body: 'gingerbread', colour: 'purple', second: 'white', pattern: 'plain', hat: 'party', prop: 'piano' }],
  ]) { const p = put(who, what, made, null, null, design, ''); book.read({ t: t - over * DAY, kind: 'did', id: p.id, said, weight: 'done', line }); }
  return book;
}

// Sam's sent folder of the last days
export function sampleMail(now, zone) {
  const t = now(), today = dayOf(t, zone), sunday = plus(today, (7 - weekday(today)) % 7 || 7), day = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }), of = (d) => day.format(new Date(`${d}T12:00:00Z`));
  const letters = [
    [5, 'Priya Nair <priya@example.com>', 'Re: Lisbon!', 'Ten days in Lisbon! I am so jealous.\nOf course I’ll water your plants while you’re gone. Leave the key under the frog.\n\nSam'],
    [9, 'Dad <dad@example.com>', 'The printer', 'I looked it up. It wants a new roller, seven dollars. I ordered one last night and it comes Friday.\nDon’t hit it again.\n\nSam'],
    [20, 'Ms. Okafor <a.okafor@example.com>', 'Slides for Thursday', 'Here are the slides, all 22 of them. The numbers on 9 are the new ones.\n\nSam'],
    [26, 'Theo <theo@example.com>', 'Re: long time!', 'Ha, yes! We should get a beer sometime. It’s been forever.\n\nSam'],
    [31, 'Aunt Rosa <rosa@example.com>', `Re: ${of(sunday)}`, `${of(sunday)} is perfect. I’ll bring the pie, the good one, not the one from the store.\n\nSam`],
    [40, 'Tom <tom@example.com>', 'Re: Re: couch', 'Sorry, sorry, sorry. It’s my back. Let me think about it.\n\nSam'],
    [44, 'Maple Street list <maple-street@example.com>', 'Re: Trash day moves to Friday', 'Got it, thanks.\n\nSam'],
    [52, 'Dr. Patel’s office <front@example.com>', 'Appointment', 'Could I come in on the 14th instead? Mornings are best.\n\nSam Lind'],
  ].map(([hours, to, subject, text], i) => ({ id: `s${i + 1}`, date: t - hours * 3600e3, to, subject, text }));
  return { sample: true, connection: async () => null, sent: async (since) => letters.filter((l) => l.date > since) };
}
