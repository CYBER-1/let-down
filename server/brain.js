// The language model behind Gary, whichever one the gateway reaches: OpenRouter, Claude or Google's Gemini. Everything
// comes back as JSON that has been checked, or not at all.

// Who writes, for each of the three: the first, and the others when it can't. LETDOWN_MODEL names another, or several with
// commas between them. A Gemini key without billing costs nothing, and gives every model a small allowance of its own. The
// best one there takes the walks, where a second more doesn't matter; at the fence the quick one answers.
const OPENROUTER = ['anthropic/claude-haiku-5.5', 'openai/gpt-oss-120b'], CLAUDE = 'claude-haiku-5-5';
const GEMINI = { fence: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'], walk: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] };

export class Brain {
  constructor(gateway, { model = process.env.LETDOWN_MODEL } = {}) { this.gateway = gateway; this.models = model ? model.split(',') : null; this.model = this.models?.[0]; this.used = 0; this.resting = new Map(); }

  async line() {
    const direct = process.env.LETDOWN_LLM;                       // for tests on your own computer: an OpenAI-style address
    if (direct) return { kind: 'openai', base: direct, provider: 'local', direct: true };
    const open = await this.gateway.find('openrouter');
    if (open) return { kind: 'openai', ...open };
    const claude = await this.gateway.find('anthropic', 'claude');
    if (claude) return { kind: 'claude', ...claude };
    const gemini = await this.gateway.find('gemini');
    return gemini ? { kind: 'gemini', ...gemini } : null;
  }

  // messages: [{ role, content }], tools: [{ name, about, takes }]. Gives { text, calls: [{ id, name, args }] }
  async say({ system, messages, tools, json = false, most = 700 }) {
    const line = await this.line();
    if (!line) throw Object.assign(new Error('no model connected'), { quiet: true });
    this.used++;
    if (line.kind === 'gemini') return this.gemini(line, { system, messages, tools, json, most });
    if (line.kind === 'claude') {
      const body = { model: this.model ?? CLAUDE, max_tokens: most + 1200, system, messages: messages.map(toClaude), output_config: { effort: 'low' }, cache_control: { type: 'ephemeral' } };
      if (tools) body.tools = tools.map((t) => ({ name: t.name, description: t.about, input_schema: t.takes }));
      const r = await this.gateway.call(line, ['v1/messages', 'messages'], { method: 'POST', json: body, headers: { 'anthropic-version': '2023-06-01' } });
      return { text: (r.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join(''), calls: (r.content ?? []).filter((c) => c.type === 'tool_use').map((c) => ({ id: c.id, name: c.name, args: c.input })), raw: r.content };
    }
    const body = { ...(this.model || line.direct ? { model: this.model ?? OPENROUTER[0] } : { models: OPENROUTER }), max_tokens: most + 900, reasoning: { effort: 'low' }, messages: [{ role: 'system', content: system }, ...messages.map(toOpenAI)] };
    if (json && this.model && !this.model.startsWith('anthropic/')) body.response_format = { type: 'json_object' };
    if (tools) body.tools = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.about, parameters: t.takes } }));
    if (line.direct) { body.reasoning_effort = process.env.LETDOWN_EFFORT ?? 'low'; body.temperature = 0.8; delete body.reasoning; }
    const r = await this.gateway.call(line, ['chat/completions', 'v1/chat/completions', 'api/v1/chat/completions'], { method: 'POST', json: body, timeout: line.direct ? 600e3 : 90e3 });
    const m = r.choices?.[0]?.message ?? {};
    return { text: m.content ?? '', calls: (m.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function?.name, args: loose(c.function?.arguments) })) };
  }

  // A Gemini model that has used up its allowance, or is overrun, rests for a while, and the next one steps in
  async gemini(line, { system, messages, tools, json, most }) {
    const body = { systemInstruction: { parts: [{ text: system }] }, generationConfig: { maxOutputTokens: most + 1500, thinkingConfig: { thinkingLevel: 'low' }, ...(json ? { responseMimeType: 'application/json' } : {}) } };
    if (tools) body.tools = [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.about, parameters: t.takes })) }];
    let why = Object.assign(new Error('every model is resting'), { quiet: true });
    for (const model of this.models ?? GEMINI[tools ? 'walk' : 'fence']) {
      if (this.resting.get(model) > Date.now()) continue;
      try {
        const r = await this.gateway.call(line, [`v1beta/models/${model}:generateContent`], { method: 'POST', json: { ...body, contents: toGemini(messages, model) }, timeout: tools ? 30e3 : 15e3 }), parts = r.candidates?.[0]?.content?.parts ?? [];
        return { text: parts.filter((p) => p.text && !p.thought).map((p) => p.text).join(''), calls: parts.filter((p) => p.functionCall).map(({ functionCall: c }, i) => ({ id: c.id ?? `call${i}`, name: c.name, args: c.args })), raw: { model, parts } };
      } catch (e) {
        if (e.status && ![404, 429, 500, 502, 503].includes(e.status)) throw e;
        const said = Number(e.body?.match(/"retryDelay":\s*"([\d.]+)s"/)?.[1] ?? 0);
        this.resting.set(model, Date.now() + (e.status === 404 || /PerDay/.test(e.body ?? '') ? 36e5 : (said || 10) * 1000)); why = e;
      }
    }
    throw why;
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

// Google wants all results of one turn in one piece, and its own turns back as they were, with the signature it put on
// every call. Another model's signature is no good, so a call that comes from one gets the stand-in from Google's manual.
function toGemini(messages, model) {
  const turns = [];
  for (const m of messages) {
    const own = m.raw?.parts?.map((p) => (m.raw.model === model || !p.functionCall ? p : { ...p, thoughtSignature: 'context_engineering_is_the_way_to_go' }));
    const parts = m.role === 'result' ? [{ functionResponse: { id: m.id, name: m.name, response: { result: m.content } } }] : own?.length ? own : [{ text: m.content || '…' }], role = m.role === 'assistant' ? 'model' : 'user';
    if (m.role === 'result' && turns.at(-1)?.role === 'user') turns.at(-1).parts.push(...parts); else turns.push({ role, parts });
  }
  return turns;
}
