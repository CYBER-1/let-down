// The owner's mail, through the gateway's Google connector. Gary reads the sent folder and nothing else, and of each
// letter only what the owner wrote: what other people said below it is cut off before he sees it.

const API = ['gmail/v1/users/me', 'v1/users/me', 'users/me'];
const text = (part) => (part?.mimeType === 'text/plain' && part.body?.data ? Buffer.from(part.body.data, 'base64url').toString() : (part?.parts ?? []).map(text).find(Boolean) ?? '');

export function ownWords(s) {
  const out = [];
  for (const l of s.replace(/\r/g, '').split('\n')) {
    if (/^\s*>/.test(l) || /^-- ?$/.test(l)) break;
    if (/^\s*(On .{6,120} wrote:|-{2,} ?(Original|Forwarded) [Mm]essage|From: .+@|Begin forwarded message)/.test(l)) break;
    out.push(l);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 3000);
}

export class Mail {
  constructor(gateway) { this.gateway = gateway; }
  async connection() { return this.gateway.find('google', 'gmail'); }
  async call(path, more) { const c = await this.connection(); if (!c) throw new Error('no mail connected'); return this.gateway.call(c, API.map((a) => `${a}/${path}`), more); }

  // The letters sent since then, newest first: [{ id, date, to, subject, text }]
  async sent(since, most = 25) {
    const list = await this.call(`messages?q=${encodeURIComponent(`in:sent after:${Math.floor(since / 1000)}`)}&maxResults=${most}`);
    return Promise.all((list.messages ?? []).map(async ({ id }) => {
      const m = await this.call(`messages/${id}?format=full`), head = (n) => m.payload?.headers?.find((h) => h.name.toLowerCase() === n)?.value ?? '';
      return { id, date: +m.internalDate, to: head('to'), subject: head('subject'), text: ownWords(text(m.payload) || m.snippet || '') };
    }));
  }

  // Only ever called from the owner's click on "Send" (index.js)
  async send({ to, subject, body }) {
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(to)) throw new Error('that is not an address');
    const head = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`);
    const raw = [`To: ${to}`, `Subject: ${head(subject.replace(/[\r\n]+/g, ' '))}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(body).toString('base64').replace(/.{76}/g, '$&\r\n')].join('\r\n');
    return this.call('messages/send', { method: 'POST', json: { raw: Buffer.from(raw).toString('base64url') } });
  }
}
