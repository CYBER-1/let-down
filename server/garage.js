// The garage. A promise that was kept goes back in its box, and if the owner has connected Box, the box is a real one:
// a printed label (SVG) in a folder called "The Garage".

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const day = (t, zone) => new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'long', day: 'numeric', year: 'numeric' }).format(t);
const wrap = (s, n) => s.split(/\s+/).reduce((l, w) => ((l.at(-1) + ' ' + w).trim().length > n ? [...l, w] : [...l.slice(0, -1), (l.at(-1) + ' ' + w).trim()]), ['']).slice(0, 4);

export function label(p, zone) {
  const did = p.story.filter((s) => s.what === 'did'), last = did.at(-1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" font-family="Barlow Condensed, Arial Narrow, Arial, sans-serif">
<rect width="800" height="500" rx="10" fill="#c99a63"/><path d="M0 236h800v28H0z" fill="#e9d9a8" opacity=".55"/><rect x="60" y="44" width="680" height="412" rx="6" fill="#fdf6e3"/><rect x="60" y="44" width="680" height="96" rx="6" fill="#d8232a"/>
<text x="90" y="112" font-size="62" font-weight="800" fill="#fff" font-style="italic">${esc(p.who.toUpperCase())}</text><text x="710" y="108" font-size="34" font-weight="700" fill="#ffd84d" text-anchor="end">7 FT.</text>
${wrap(p.what, 34).map((l, i) => `<text x="90" y="${200 + i * 42}" font-size="38" font-weight="700" fill="#1f2a44">${esc(l)}</text>`).join('')}
<text x="90" y="372" font-size="26" fill="#1f2a44">Promised ${day(p.made, zone)}. Kept ${day(p.over ?? Date.now(), zone)}.</text>${last ? `<text x="90" y="412" font-size="24" fill="#5a4a36" font-style="italic">${esc(`“${last.said}”`.slice(0, 64))}</text>` : ''}
<text x="710" y="412" font-size="22" font-weight="700" fill="#d8232a" text-anchor="end">1 PROMISE, KEPT</text></svg>`;
}

export class Garage {
  constructor(gateway) { this.gateway = gateway; }
  async connection() { return this.gateway.find('box'); }

  async folder(c) {
    if (this.place) return this.place;
    const { entries = [] } = await this.gateway.call(c, ['2.0/folders/0/items?limit=1000&fields=id,name,type']);
    return (this.place = entries.find((e) => e.type === 'folder' && e.name === 'The Garage')?.id ?? (await this.gateway.call(c, ['2.0/folders'], { method: 'POST', json: { name: 'The Garage', parent: { id: '0' } } })).id);
  }

  // Gives a link to the box, or null if Box is not connected
  async put(p, zone) {
    const c = await this.connection();
    if (!c) return null;
    const form = new FormData(), name = `${p.who}, ${p.what}, kept ${new Date(p.over).toISOString().slice(0, 10)}, ${p.id}.svg`.replace(/[\\/:*?"<>|]/g, ' ');
    form.append('attributes', JSON.stringify({ name, parent: { id: await this.folder(c) } }));
    form.append('file', new Blob([label(p, zone)], { type: 'image/svg+xml' }), name);
    const r = await this.gateway.call(c, ['api/2.0/files/content', '2.0/files/content', 'upload/api/2.0/files/content'], { method: 'POST', form });
    return `https://app.box.com/file/${r.entries[0].id}`;
  }
}
