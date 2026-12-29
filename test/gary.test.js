import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Brain, loose } from '../server/brain.js';
import { Gary, HELP, invented, line } from '../server/gary.js';
import { Gateway } from '../server/gateway.js';
import { evening, parse, sew, weigh, whichDay } from '../server/rules.js';
import { Book } from '../server/book.js';
import { fakeGateway, NOON } from './gateway.js';

const ZONE = 'America/Los_Angeles', TODAY = '2026-12-29';

test('days are read the way people say them', () => {
  for (const [said, day] of [['by Sunday', '2027-01-03'], ['tomorrow', '2026-12-30'], ['this weekend', '2027-01-02'], ['by Jan 5', '2027-01-05'], ['on March 3rd', '2027-03-03'], ['in two weeks', '2027-01-12'], ['before the end of the month', '2026-12-31'], ['someday', null]]) assert.equal(whichDay(`I told Bo I'd call ${said}`, TODAY), day, said);
});

test('eight in the evening is eight in the evening where the owner lives', () => {
  assert.equal(new Date(evening('2027-01-03', ZONE)).toISOString(), '2027-01-04T04:00:00.000Z');
  assert.equal(new Date(evening('2027-07-03', 'Europe/Berlin')).toISOString(), '2027-07-03T18:00:00.000Z');
});

test('a promise is understood without a model, and its day stays off the sign', () => {
  assert.deepEqual(parse('I told Dad I’d fix his printer by Sunday', TODAY), { who: 'Dad', what: 'fix his printer', due: '2027-01-03' });
  assert.deepEqual(parse('I need to call Aunt Jo tomorrow night', TODAY), { who: 'Aunt Jo', what: 'call Aunt Jo', due: '2026-12-30' });
  assert.equal(parse('It is snowing', TODAY), null);
  assert.equal(sew('Dad', 'fix his printer').prop, 'printer');
});

test('wind is not air', () => {
  assert.equal(weigh('It’s back on her porch, washed'), 'done');
  assert.equal(weigh('I will do it tomorrow'), 'wind');
  assert.equal(weigh('Bought the roller, seven dollars'), 'small');
  assert.equal(weigh('Fixed it. It prints.'), 'done');
  assert.equal(weigh('I forgot'), 'none');
});

test('what the model says is cleaned, and its examples are not accepted as lines', () => {
  assert.equal(line('“Seven feet of trouble!!”'), 'Seven feet of trouble.');
  assert.throws(() => line('You can\'t pump with a calendar!'), /one of the examples/);
  assert.throws(() => line('x'.repeat(130)));
  assert.deepEqual(loose('Sure: {"a": 1,} there'), { a: 1 });
});

test('a day nobody named is found in a letter', () => {
  assert.equal(invented('I will be there by noon tomorrow.', 'fix his printer'), 'noon');
  assert.equal(invented('I will be there on Sunday.', 'Due Sunday, January 3, 2027'), undefined);
});

test('the model sews the figure, but the calendar is ours', async (t) => {
  const g = await fakeGateway({ model: () => JSON.stringify({ who: 'Dad', what: 'fix his printer.', due: '2031-01-01', design: { body: 'dragon', prop: 'printer', colour: 'red', hat: 'santa' }, line: 'Seven feet of your father.' }) });
  const gary = new Gary(new Brain(new Gateway({ places: [g.place] })), { zone: ZONE, now: () => NOON });
  t.after(() => g.close());
  const got = await gary.hear('I told Dad I’d fix his printer by Sunday');
  assert.equal(got.by, 'model');
  assert.equal(got.what, 'fix his printer');
  assert.equal(got.due, evening('2027-01-03', ZONE));
  assert.equal(got.design.body, 'person');
  assert.equal(got.design.hat, 'santa');
});

test('a model that talks nonsense twice is left out', async (t) => {
  const g = await fakeGateway({ model: () => 'Ho ho ho' }), gary = new Gary(new Brain(new Gateway({ places: [g.place] })), { zone: ZONE, now: () => NOON }), quiet = console.error;
  console.error = () => {};
  t.after(() => g.close());
  const got = await gary.hear('I told Dad I’d fix his printer');
  console.error = quiet;
  assert.equal(got.by, 'heart');
  assert.equal(got.who, 'Dad');
  assert.equal(g.talks.length, 2);
});

test('a letter that makes up a day is written again', async (t) => {
  const bodies = ['Hi Dad,\n\nI will fix it by noon tomorrow.', 'Hi Dad,\n\nThe roller is ordered. Can I come over when it is here?'], g = await fakeGateway({ model: () => JSON.stringify({ subject: 'The printer', body: bodies.shift(), line: 'Short. He will read it twice.' }) });
  const book = new Book(null, () => NOON), p = book.promise('Dad', 'fix his printer'), gary = new Gary(new Brain(new Gateway({ places: [g.place] })), { zone: ZONE, name: 'Sam', now: () => NOON });
  t.after(() => g.close());
  const got = await gary.letter(p);
  assert.match(got.body, /The roller is ordered/);
  assert.match(g.talks.at(-1).messages.at(-1).content, /nobody named that day/);
});

test('somebody who is in trouble gets help and no joke', async () => {
  const gary = new Gary({ json: () => assert.fail('the model is not asked') }, { now: () => NOON });
  assert.equal((await gary.hear('I told Ann I would call but I want to end my life')).care, HELP);
});
