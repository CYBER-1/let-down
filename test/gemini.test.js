import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gateway } from '../server/gateway.js';
import { Brain } from '../server/brain.js';
import { fakeGateway } from './gateway.js';

const TOOL = [{ name: 'open_letter', about: 'Read a letter.', takes: { type: 'object', properties: { letter: { type: 'string' } }, required: ['letter'] } }];
const brain = (g) => new Brain(new Gateway({ places: [g.place] }), { model: 'one,two' });

test('a Gemini model that has used up its allowance rests, and the next one answers', async (t) => {
  const asked = [], g = await fakeGateway({ providers: ['gemini'], model: (ask, name) => { asked.push(name); return name === 'one' ? { status: 429, message: 'Quota exceeded', details: [{ retryDelay: '40s' }] } : [{ text: 'thinking', thought: true }, { text: '{"line":"Fine."}' }]; } }), b = brain(g);
  t.after(() => g.close());
  const get = () => b.json({ system: 's', messages: [{ role: 'user', content: 'u' }], check: (x) => x.line });
  assert.equal(await get(), 'Fine.');
  assert.equal(await get(), 'Fine.');
  assert.deepEqual(asked, ['one', 'two', 'two']);
});

test('Gemini gets its own turns back as they were, and all results of one turn in one piece', async (t) => {
  const asks = [], calls = [{ functionCall: { id: 'a', name: 'open_letter', args: { letter: 's1' } }, thoughtSignature: 'sig' }, { functionCall: { id: 'b', name: 'open_letter', args: { letter: 's2' } } }];
  const g = await fakeGateway({ providers: ['gemini'], model: (ask, name) => { asks.push([name, ask]); return asks.length === 2 ? { status: 503, message: 'High demand' } : asks.length === 1 ? calls : [{ text: 'Done.' }]; } }), b = brain(g);
  t.after(() => g.close());
  const talk = [{ role: 'user', content: 'Go.' }], first = await b.say({ system: 's', messages: talk, tools: TOOL });
  assert.deepEqual(first.calls, [{ id: 'a', name: 'open_letter', args: { letter: 's1' } }, { id: 'b', name: 'open_letter', args: { letter: 's2' } }]);
  talk.push({ role: 'assistant', content: first.text, calls: first.calls, raw: first.raw }, ...first.calls.map((c) => ({ role: 'result', id: c.id, name: c.name, content: `read ${c.args.letter}` })));
  assert.equal((await b.say({ system: 's', messages: talk, tools: TOOL })).text, 'Done.');
  const [, [same, again], [other, moved]] = asks;
  assert.deepEqual([same, other], ['one', 'two']);
  assert.deepEqual(again.contents.map((c) => c.role), ['user', 'model', 'user']);
  assert.deepEqual(again.contents[1].parts, calls, 'its own signature comes back');
  assert.deepEqual(again.contents[2].parts.map((p) => [p.functionResponse.id, p.functionResponse.response.result]), [['a', 'read s1'], ['b', 'read s2']]);
  assert.notEqual(moved.contents[1].parts[0].thoughtSignature, 'sig', 'and does not go to another model');
});
