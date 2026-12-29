// A small gateway for the tests: it answers like Fly.io's, with a mailbox, a Box folder and a model that says what the
// test tells it to. Every call is kept in `asked`, what the model was sent in `talks`.

import { createServer } from 'node:http';

const b64 = (s) => Buffer.from(s).toString('base64url');

export async function fakeGateway({ providers = ['openrouter', 'google', 'box'], letters = [], model = () => '{}' } = {}) {
  const asked = [], talks = [], sent = [], files = [], folders = [], text = new Map(letters.map((l, i) => [`m${i + 1}`, l]));
  const server = createServer(async (req, res) => {
    const parts = [];
    for await (const c of req) parts.push(c);
    const raw = Buffer.concat(parts).toString(), url = new URL(req.url, 'http://gateway'), json = (data, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
    asked.push({ method: req.method, path: url.pathname, raw, headers: req.headers });
    const at = `http://127.0.0.1:${server.address().port}/v1/gateway`;
    if (url.pathname === '/v1/gateway/list') return json({ connections: providers.map((p) => ({ provider: p, id: `conn_${p}`, gateway_base_url: `${at}/${p}/conn_${p}` })), available: [{ provider: 'github', setup_url: 'https://example.com/setup' }] });
    const [, provider, path] = url.pathname.match(/^\/v1\/gateway\/(\w+)\/conn_\w+\/(.*)$/) ?? [];
    if (provider === 'openrouter' && path === 'v1/chat/completions') {
      talks.push(JSON.parse(raw));
      const answer = await model(talks.at(-1)), message = typeof answer === 'string' ? { content: answer } : { content: null, tool_calls: answer.map((c, i) => ({ id: `c${i}`, type: 'function', function: { name: c[0], arguments: JSON.stringify(c[1]) } })) };
      return json({ choices: [{ message }] });
    }
    if (provider === 'google' && path === 'gmail/v1/users/me/messages') return json({ messages: [...text.keys()].map((id) => ({ id })) });
    if (provider === 'google' && path === 'gmail/v1/users/me/messages/send') { sent.push(Buffer.from(JSON.parse(raw).raw, 'base64url').toString()); return json({ id: 'sent1' }); }
    if (provider === 'google' && path?.startsWith('gmail/v1/users/me/messages/')) {
      const l = text.get(path.split('/').at(-1));
      return json({ internalDate: String(l.date), snippet: '', payload: { mimeType: 'multipart/alternative', headers: [{ name: 'To', value: l.to }, { name: 'Subject', value: l.subject }], parts: [{ mimeType: 'text/plain', body: { data: b64(l.text) } }, { mimeType: 'text/html', body: { data: b64('<p>no</p>') } }] } });
    }
    if (provider === 'box' && path === '2.0/folders/0/items') return json({ entries: folders });
    if (provider === 'box' && path === '2.0/folders') { const f = { type: 'folder', id: `f${folders.length + 1}`, name: JSON.parse(raw).name }; folders.push(f); return json(f, 201); }
    if (provider === 'box' && path === 'api/2.0/files/content') { files.push(raw); return json({ entries: [{ id: String(100 + files.length) }] }, 201); }
    return json({ error: 'not found' }, 404);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { place: `http://127.0.0.1:${server.address().port}/v1/gateway`, asked, talks, sent, files, folders, close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}

export const NOON = Date.parse('2026-12-29T20:00:00Z'); // Tuesday, noon in California
