// The language model behind Gary, whichever one the gateway reaches: OpenRouter (Fly.io's managed connector needs no
// account of its own), or Claude. Everything comes back as JSON that has been checked, or not at all.

// The first one writes; the second steps in when the first can't be reached. LETDOWN_MODEL picks another.
const WRITERS = ['anthropic/claude-haiku-5.5', 'openai/gpt-oss-120b'];

export class Brain {
  constructor(gateway, { model = process.env.LETDOWN_MODEL } = {}) { this.gateway = gateway; this.model = model; this.used = 0; }

  async line() {
    const direct = process.env.LETDOWN_LLM;                       // for tests on your own computer: an OpenAI-style address
    if (direct) return { kind: 'openai', base: direct, provider: 'local', direct: true };
    const open = await this.gateway.find('openrouter');
    if (open) return { kind: 'openai', ...open };
    const claude = await this.gateway.find('anthropic', 'claude');
    return claude ? { kind: 'claude', ...claude } : null;
  }

  // messages: [{ role, content }], tools: [{ name, about, takes }]. Gives { text, calls: [{ id, name, args }] }
  async say({ system, messages, tools, json = false, most = 700 }) {
    const line = await this.line();
    if (!line) throw Object.assign(new Error('no model connected'), { quiet: true });
    this.used++;
    if (line.kind === 'claude') {
      const body = { model: this.model ?? 'claude-opus-5-6', max_tokens: most + 1200, system, messages: messages.map(toClaude), output_config: { effort: 'low' } };
      if (tools) body.tools = tools.map((t) => ({ name: t.name, description: t.about, input_schema: t.takes }));
      const r = await this.gateway.call(line, ['v1/messages', 'messages'], { method: 'POST', json: body, headers: { 'anthropic-version': '2023-06-01' } });
      return { text: (r.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join(''), calls: (r.content ?? []).filter((c) => c.type === 'tool_use').map((c) => ({ id: c.id, name: c.name, args: c.input })), raw: r.content };
    }
    const body = { ...(this.model || line.direct ? { model: this.model ?? WRITERS[0] } : { models: WRITERS }), max_tokens: most + 900, reasoning: { effort: 'low' }, messages: [{ role: 'system', content: system }, ...messages.map(toOpenAI)] };
    if (json && this.model && !this.model.startsWith('anthropic/')) body.response_format = { type: 'json_object' };
    if (tools) body.tools = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.about, parameters: t.takes } }));
    if (line.direct) { body.reasoning_effort = process.env.LETDOWN_EFFORT ?? 'low'; body.temperature = 0.8; delete body.reasoning; }
    const r = await this.gateway.call(line, ['chat/completions', 'v1/chat/completions', 'api/v1/chat/completions'], { method: 'POST', json: body, timeout: line.direct ? 600e3 : 90e3 });
    const m = r.choices?.[0]?.message ?? {};
    return { text: m.content ?? '', calls: (m.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function?.name, args: loose(c.function?.arguments) })) };
  }

  // One answer as JSON. `check` returns the cleaned answer or throws; one second try with the reason why it was wrong.
  async json({ system, messages, check, most }) {
    let talk = messages, why;
    for (let n = 0; n < 2; n++) {
      const { text } = await this.say({ system, messages: talk, json: true, most });
      try { const got = loose(text); if (!got) throw new Error('that was not JSON'); return check(got); } catch (e) { why = e; talk = [...messages, { role: 'assistant', content: text.slice(0, 1500) || '…' }, { role: 'user', content: `That can't be used: ${e.message}. Answer again, only the JSON object.` }]; }
    }
    throw why;
  }
}

export function loose(text) {
  if (text && typeof text === 'object') return text;
  const s = String(text ?? ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { try { return JSON.parse(s.slice(a, b + 1).replace(/[\u201c\u201d]/g, '"').replace(/,\s*([}\]])/g, '$1')); } catch { return null; } }
}

function toOpenAI(m) {
  if (m.role === 'result') return { role: 'tool', tool_call_id: m.id, content: m.content };
  if (m.calls?.length) return { role: 'assistant', content: m.content || null, tool_calls: m.calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args ?? {}) } })) };
  return { role: m.role, content: m.content };
}

function toClaude(m) {
  if (m.role === 'result') return { role: 'user', content: [{ type: 'tool_result', tool_use_id: m.id, content: m.content }] };
  return m.raw ? { role: 'assistant', content: m.raw } : { role: m.role, content: m.content };
}
