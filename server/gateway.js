// The gateway of a Fly.io Sprite. Gary's machine holds no key at all: it calls the gateway, and the gateway adds the
// credentials outside the machine. Which accounts Gary can reach is decided in the Fly.io dashboard, not here.
//
//   GET <gateway>/list                                        what is connected, and what could be
//   ANY <gateway>/<provider>/<connection>/<path of the API>   the call itself

const PLACES = ['http://sprite.internal/v1/gateway', 'https://api.sprites.dev/v1/gateway'];

export class Gateway {
  constructor({ places = process.env.GATEWAY ? [process.env.GATEWAY] : PLACES, fetch: go = fetch } = {}) { this.places = places; this.go = go; this.known = null; this.paths = new Map(); }

  // [{ provider, base, snippet }] and [{ provider, setup }], read forgivingly: the list may grow new fields
  async list(fresh = false) {
    if (this.known && !fresh && Date.now() - this.known.t < 60e3) return this.known;
    let error = null;
    for (const place of this.places) {
      try {
        const r = await this.go(`${place}/list`, { signal: AbortSignal.timeout(6000) });
        if (!r.ok) { error = `the gateway answered ${r.status}`; continue; }
        const connected = [], available = [];
        (function look(v, name) {
          if (Array.isArray(v)) return v.forEach((x) => look(x, name));
          if (!v || typeof v !== 'object') return;
          const provider = [v.provider, v.provider_id, v.slug, v.name, name].find((x) => typeof x === 'string' && x)?.toLowerCase();
          if (typeof v.gateway_base_url === 'string') connected.push({ provider, base: v.gateway_base_url.replace(/\/+$/, ''), snippet: String(v.usage_snippet ?? v.example ?? '') });
          else if (typeof v.setup_url === 'string') available.push({ provider, setup: v.setup_url });
          else for (const [k, x] of Object.entries(v)) look(x, k);
        })(await r.json(), '');
        return (this.known = { t: Date.now(), connected, available, error: null });
      } catch (e) { error = String(e.cause?.code ?? e.message ?? e); }
    }
    return (this.known = { t: Date.now(), connected: [], available: [], error });
  }

  async find(...names) { const { connected } = await this.list(); return connected.find((c) => names.some((n) => c.provider?.replace(/[^a-z]/g, '').includes(n))) ?? null; }

  // One call through the gateway. `paths` are the places where this API may begin; the first that isn't 404 is remembered.
  async call(connection, paths, { method = 'GET', json, form, headers = {}, timeout = 60e3 } = {}) {
    const kind = `${connection.base} ${paths[0].split('?')[0].split('/').slice(-1)}`, known = this.paths.get(kind);
    const tries = known === undefined ? paths.map((p, i) => [p, i]) : [[paths[known], known]];
    let last;
    for (const [path, i] of tries) {
      last = await this.go(`${connection.base}/${path}`, { method, headers: { ...(json ? { 'content-type': 'application/json' } : {}), ...headers }, body: json ? JSON.stringify(json) : form, signal: AbortSignal.timeout(timeout) });
      if (last.status === 404 && tries.length > 1) continue;
      if (last.ok) this.paths.set(kind, i);
      break;
    }
    if (!last.ok) { const body = await last.text().catch(() => ''); throw Object.assign(new Error(`${connection.provider} answered ${last.status}: ${body.slice(0, 200)}`), { status: last.status, body }); }
    return last.json();
  }
}
