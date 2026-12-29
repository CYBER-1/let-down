// Gary's mailbox, through the gateway's AgentMail connector. He has an address of his own, and the owner puts it on Bcc
// when they promise somebody something: Gary reads what he was shown and nothing else. He opens only letters that come
// from the owner's own address, and of each one only what the owner wrote; what other people said below it is cut off
// before he sees it. Nothing in this program can send a letter.

import { randomInt } from 'node:crypto';

const LEFT = ['spam', 'blocked', 'trash', 'unauthenticated'];   // letters with one of these labels stay closed
export const address = (s) => (String(s ?? '').match(/<([^<>]+)>\s*$/)?.[1] ?? String(s ?? '')).trim().toLowerCase();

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
  // from: gives the owner's address
  constructor(gateway, from = () => '') { this.gateway = gateway; this.from = from; }
  connection() { return this.gateway.find('agentmail'); }

  async call(path, more) {
    const c = await this.connection();
    if (!c) throw new Error('Gary has no mailbox');
    return this.gateway.call(c, [`v0/${path}`, path], more);
  }

  // Gary's address: the mailbox with his name on it, or a new one. With a key that can't make one, the first there is
  address() {
    this.box ??= this.settle().catch((e) => { this.box = undefined; throw e; });
    return this.box;
  }
  async settle() {
    const { inboxes = [] } = await this.call('inboxes?limit=50');
    const his = inboxes.find((b) => /gary/i.test(`${b.display_name ?? ''} ${b.email ?? b.inbox_id}`));
    if (his) return his.inbox_id;
    let problem;
    for (const username of ['gary.next.door', `gary.next.door.${randomInt(100, 1000)}`, undefined]) {   // the first one may be taken
      try { return (await this.call('inboxes', { method: 'POST', json: { username, display_name: 'Gary, next door', client_id: 'let-down-gary' } })).inbox_id; } catch (e) { problem = e; }
    }
    if (inboxes[0]) return inboxes[0].inbox_id;
    throw problem;
  }

  // The letters he was shown since then, newest first: [{ id, date, to, subject, text }]
  async sent(since, most = 25) {
    const own = address(this.from());
    if (!own) return [];
    const box = await this.address(), at = `inboxes/${encodeURIComponent(box)}/messages`;
    const { messages = [] } = await this.call(`${at}?after=${encodeURIComponent(new Date(since).toISOString())}&limit=${most}`);
    const mine = messages.filter((m) => address(m.from) === own && !(m.labels ?? []).some((l) => LEFT.includes(l)));
    return Promise.all(mine.map(async ({ message_id: id }) => {
      const m = await this.call(`${at}/${encodeURIComponent(id)}`), to = [...(m.to ?? []), ...(m.cc ?? [])].find((a) => ![own, address(box)].includes(address(a)));
      return { id, date: Date.parse(m.timestamp), to: to ?? 'Gary', subject: m.subject ?? '', text: ownWords(m.extracted_text ?? m.text ?? '') };
    }));
  }
}
