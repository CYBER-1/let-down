// A small gateway for the tests: it answers like Fly.io's, with a mailbox, a Box folder and a model that says what the
// test tells it to. Every call is kept in `asked`, what the model was sent in `talks`.

import { createServer } from 'node:http';

export async function fakeGateway({ providers = ['openrouter', 'agentmail', 'box'], letters = [], model = () => '{}', inboxes = [], taken = [], narrow = false } = {}) {
  const asked = [], talks = [], files = [], folders = [], messages = letters.map((l, i) => ({ message_id: `<m${i + 1}@mail.example>`, labels: ['received'], ...l }));
  const server = createServer(async (req, res) => {
    const parts = [];
    for await (const c of req) parts.push(c);
    const raw = Buffer.concat(parts).toString(), url = new URL(req.url, 'http://gateway'), json = (data, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
    asked.push({ method: req.method, path: url.pathname, raw, headers: req.headers });
    const at = `http://127.0.0.1:${server.address().port}/v1/gateway`;
    if (url.pathname === '/v1/gateway/list') return json({ connections: providers.map((p) => ({ provider: p, id: `conn_${p}`, gateway_base_url: `${at}/${p}/conn_${p}` })), available: ['github', 'agentmail'].map((provider) => ({ provider, setup_url: `https://example.com/setup/${provider}` })) });
    const [, provider, path] = url.pathname.match(/^\/v1\/gateway\/(\w+)\/conn_\w+\/(.*)$/) ?? [];
    if (provider === 'openrouter' && path === 'v1/chat/completions') {
      talks.push(JSON.parse(raw));
      const answer = await model(talks.at(-1)), message = typeof answer === 'string' ? { content: answer } : { content: null, tool_calls: answer.map((c, i) => ({ id: `c${i}`, type: 'function', function: { name: c[0], arguments: JSON.stringify(c[1]) } })) };
      return json({ choices: [{ message }] });
    }
    if (provider === 'gemini') {
      const answer = await model(JSON.parse(raw), path.match(/models\/(.+):generateContent$/)?.[1]);
      return json(answer.status ? { error: answer } : { candidates: [{ content: { role: 'model', parts: answer } }] }, answer.status ?? 200);
    }
    if (provider === 'agentmail' && path === 'v0/inboxes') {
      if (req.method === 'POST') {
        const { username, display_name } = JSON.parse(raw), email = `${username}@mail.example`;
        if (/[,<>@"]/.test(display_name)) return json({ name: 'ValidationError', message: 'Display name contains invalid character(s)' }, 400);   // the real one refuses a comma
        if (taken.includes(username) || narrow) return json({ name: 'IsTakenError' }, 403);
        inboxes.push({ inbox_id: email, email, display_name });
      }
      return json(req.method === 'POST' ? inboxes.at(-1) : { count: inboxes.length, inboxes });
    }
    const [, box, id] = path?.match(/^v0\/inboxes\/([^/]+)\/messages(?:\/(.+))?$/) ?? [];
    if (provider === 'agentmail' && decodeURIComponent(box ?? '') === (inboxes.find((b) => b.display_name?.startsWith('Gary')) ?? inboxes[0])?.inbox_id) {
      const m = id && messages.find((x) => x.message_id === decodeURIComponent(id)); if (id && !m) return json({ error: 'not found' }, 404);
      return json(m || { count: messages.length, messages: messages.filter((x) => x.timestamp > url.searchParams.get('after')).map(({ text, ...x }) => ({ ...x, preview: text.slice(0, 40) })) });
    }
    if (provider === 'box' && path === '2.0/folders/0/items') return json({ entries: folders });
    if (provider === 'box' && path === '2.0/folders') { const f = { type: 'folder', id: `f${folders.length + 1}`, name: JSON.parse(raw).name }; folders.push(f); return json(f, 201); }
    if (provider === 'box' && path === 'upload/files/content') { files.push(raw); return json({ entries: [{ id: String(100 + files.length) }] }, 201); }
    return json({ error: 'not found' }, 404);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { place: `http://127.0.0.1:${server.address().port}/v1/gateway`, asked, talks, files, folders, inboxes, messages, close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}

export const NOON = Date.parse('2026-12-29T20:00:00Z'); // Tuesday, noon in California
