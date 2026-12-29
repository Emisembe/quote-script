/*
 * Optional offline AI answers for the Reading Room. A small language model runs inside the
 * browser on the computer's graphics card (WebGPU), through the web-llm library embedded in this
 * file as dormant text. The model is downloaded once (the only time internet is needed), stored in
 * the browser, and after that works offline.
 *
 * The AI only writes the answer to a viewer's question. It is given the person's real chart facts
 * and the question engine's draft, must not invent placements, dates or numbers, and every answer
 * is checked before it is used; anything that fails the check, takes too long, or touches a
 * safety topic falls back to the built-in question engine.
 */
(function (root) {
  'use strict';
  const MODELS = {
    small: { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', name: 'Small', size: 'about 0.9 GB', note: 'fastest, simplest answers' },
    balanced: { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', name: 'Balanced', size: 'about 1.6 GB', note: 'recommended' },
    best: { id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC', name: 'Best', size: 'about 2.3 GB', note: 'best answers, needs a strong graphics card' }
  };
  // Question types the AI never answers: the engine's careful wording is used instead.
  const ENGINE_ONLY = new Set(['crisis', 'abuse', 'health', 'death', 'gamble', 'legal', 'invest', 'hello']);
  const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

  let lib = null, engine = null, worker = null, modelKey = null, state = 'off', progress = 0, lastError = '', busy = Promise.resolve(), times = [];
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) { /* ignore */ } });
  // avgSecs: how long recent answers took on this computer (for the speed tip).
  const status = () => ({ state, progress, model: modelKey, error: lastError, supported: supported(), avgSecs: times.length ? Math.round(times.reduce((x, y) => x + y, 0) / times.length) : null });
  const supported = () => typeof navigator !== 'undefined' && !!navigator.gpu;

  // Turn the embedded library text into a module once.
  async function library() {
    if (lib) return lib;
    const el = document.getElementById('webllm-lib');
    if (!el) throw new Error('The AI library is not included in this copy of the show.');
    const url = URL.createObjectURL(new Blob([el.textContent], { type: 'text/javascript' }));
    lib = await import(url);
    lib.__url = url;
    return lib;
  }
  const appConfig = L => ({ ...L.prebuiltAppConfig, cacheBackend: 'indexeddb' });
  // Module workers cannot start from a page opened as a local file, but classic workers can, so
  // the library's single export statement is turned into a plain object for the worker.
  function classicWorkerSource() {
    const code = document.getElementById('webllm-lib').textContent;
    const at = code.lastIndexOf('export {');
    if (at < 0) throw new Error('Unexpected AI library format.');
    const list = code.slice(at + 8, code.indexOf('}', at)).split(',').map(x => x.trim()).filter(Boolean)
      .map(x => { const [local, as] = x.split(/\s+as\s+/); return `${as || local}: ${local}`; });
    return code.slice(0, at) + `\nself.webllm = { ${list.join(', ')} };\nconst kiHandler = new self.webllm.WebWorkerMLCEngineHandler();\nself.onmessage = m => kiHandler.onmessage(m);\n`;
  }

  // The f16 models need a graphics card that supports 16-bit shaders; otherwise use the f32 build.
  async function resolveId(key) {
    let id = MODELS[key].id;
    try { const a = await navigator.gpu.requestAdapter(); if (a && !a.features.has('shader-f16')) id = id.replace('q4f16_1', 'q4f32_1'); } catch (e) { /* keep f16 */ }
    return id;
  }

  async function isDownloaded(key) {
    if (!supported()) return false;
    try { const L = await library(); return await L.hasModelInCache(await resolveId(key), appConfig(L)); } catch (e) { return false; }
  }

  // Load (and, the first time, download) a model. Runs in a Web Worker when possible so the
  // hosts keep animating smoothly while the AI works.
  async function load(key) {
    if (!supported()) { state = 'unsupported'; emit(); throw new Error('This browser has no WebGPU.'); }
    if (engine && modelKey === key) { state = 'ready'; emit(); return; }
    await unload();
    state = 'loading'; progress = 0; lastError = ''; modelKey = key; emit();
    try {
      const L = await library(), id = await resolveId(key);
      const cfg = { appConfig: appConfig(L), initProgressCallback: r => { progress = Math.round((r.progress || 0) * 100); emit(); } };
      try {
        worker = new Worker(URL.createObjectURL(new Blob([classicWorkerSource()], { type: 'text/javascript' })));
        // If the worker itself fails, fall back to the page at once instead of waiting forever.
        const failed = new Promise((_, reject) => worker.addEventListener('error', e => { e.preventDefault(); reject(new Error('worker: ' + (e.message || 'failed to start'))); }, { once: true }));
        engine = await Promise.race([L.CreateWebWorkerMLCEngine(worker, id, cfg), failed]);
      } catch (err) {
        console.warn('AI worker unavailable, running on the page instead:', err);
        if (worker) { worker.terminate(); worker = null; }
        engine = await L.CreateMLCEngine(id, cfg);
      }
      state = 'ready'; progress = 100; times = []; emit();
      // Warm the graphics card up now, so the first real answer is not the slow one.
      const e = engine;
      busy = busy.then(() => e.chat.completions.create({ messages: [{ role: 'user', content: 'Say hello in three words.' }], max_tokens: 6 })).catch(() => {});
    } catch (err) {
      engine = null; state = 'error'; lastError = String(err && err.message || err); emit(); throw err;
    }
  }
  async function unload() {
    try { if (engine && engine.unload) await engine.unload(); } catch (e) { /* ignore */ }
    if (worker) { worker.terminate(); worker = null; }
    engine = null; if (state !== 'unsupported') state = 'off'; emit();
  }
  async function remove(key) {
    await unload();
    const L = await library();
    await L.deleteModelAllInfoInCache(await resolveId(key), appConfig(L));
    emit();
  }

  // ---------- writing an answer ----------
  function factsOf(c) {
    if (!c) return null;
    const E = root.ChartEngine, at = k => { const p = c.points.find(x => x.key === k); return p ? E.SIGNS[E.signOf(p.lon).index] : null; };
    const f = {};
    for (const [k, label] of [['sun', 'Sun'], ['moon', 'Moon'], ['mercury', 'Mercury'], ['venus', 'Venus'], ['mars', 'Mars'], ['jupiter', 'Jupiter'], ['saturn', 'Saturn'], ['nnode', 'North Node']]) {
      if (k === 'moon' && c.moonOptions) { f.Moon = `${E.SIGNS[c.moonOptions[0]].name} or ${E.SIGNS[c.moonOptions[1]].name} (uncertain without a birth time)`; continue; }
      const s = at(k); if (s) f[label] = `${s.name} (${s.element}, ${s.mode})`;
    }
    if (!c.noHouses) { const a = at('asc'), m = at('mc'); if (a) f.Rising = a.name; if (m) f.Midheaven = m.name; }
    return f;
  }
  function prompt({ question, name, facts, draft, host }) {
    const system = [
      `You are ${host || 'a co-host'} on "Reading Room", a warm live-stream show where astrology is used for reflection and entertainment, never prediction.`,
      'Answer the viewer\'s question in 90 to 150 words of plain spoken English that will be read aloud by a text-to-speech voice.',
      'Rules: use only the chart facts you are given and never invent other placements, houses, dates, years or numbers. Do not mention any timing or dates. Do not predict or promise outcomes; speak about tendencies, needs and choices. Do not claim to know what another person feels or does. No medical, legal or financial advice.',
      'Style: speak directly to the viewer by name, warm and specific, short sentences, no lists, no headings, no symbols, no emoji, no quotation marks. End with one practical suggestion.'
    ].join(' ');
    const lines = [`Viewer: ${name || 'a viewer'}`, `Question: ${question}`];
    lines.push(facts ? `Chart facts: ${Object.entries(facts).map(([k, v]) => `${k} in ${v}`).join('; ')}.` : 'Chart facts: none given (no birthdate). Answer generally and invite them to share their birthdate.');
    if (draft) lines.push(`Notes from the show's reference library, to stay consistent with: ${draft}`);
    lines.push('Write the answer now.');
    return [{ role: 'system', content: system }, { role: 'user', content: lines.join('\n') }];
  }
  // Clean and check an answer. Returns the text, or null if it should not go on air.
  function vet(text, facts, question) {
    let t = String(text || '').replace(/\*\*?|__|#+\s*|^[\s>*-]+/gm, '').replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim();
    const end = Math.max(t.lastIndexOf('.'), t.lastIndexOf('!'), t.lastIndexOf('?'));
    if (end > 0) t = t.slice(0, end + 1);
    const words = t.split(/\s+/).length;
    if (words < 40 || words > 230) return null;
    if (/\bas an ai\b|language model|i cannot|i can't help|i'm sorry,? but|http|www\.|\b(19|20)\d\d\b|guarantee|definitely will|100 ?%/i.test(t)) return null;
    // Signs mentioned must be ones in the chart facts, or named in the question.
    const allowed = new Set(SIGN_NAMES.filter(s => (facts && Object.values(facts).join(' ').includes(s)) || new RegExp(`\\b${s}\\b`, 'i').test(question)));
    if (SIGN_NAMES.some(s => new RegExp(`\\b${s}\\b`).test(t) && !allowed.has(s))) return null;
    return t;
  }

  // Answer a queue entry's question. Resolves to { text, model } or null (use the engine).
  async function answerFor(entry, opts = {}) {
    if (state !== 'ready' || !engine) return null;
    const question = entry.question || (entry.person && entry.person.question) || '';
    if (!question || entry.type === 'pair' || entry.type === 'card') return null;
    const A = root.KIAnswers, R = root.KIReadings;
    if (A.isCrisis(question)) return null;
    const p = entry.person && entry.person.date ? entry.person : null;
    let c = null; try { if (p) c = R.chartOf(p); } catch (e) { c = null; }
    const qa = A.answer(question, { c, name: '' });
    if (ENGINE_ONLY.has(qa.id)) return null;
    const facts = factsOf(c), draft = [...qa.lines.core, ...qa.lines.advice].join(' ').slice(0, 900);
    const messages = prompt({ question, name: (p && p.name) || entry.name, facts, draft, host: opts.host });
    // One answer at a time; the model is shared.
    const job = busy.then(async () => {
      const t0 = performance.now();
      const r = await engine.chat.completions.create({ messages, temperature: 0.7, top_p: 0.9, max_tokens: 300 });
      times = times.concat((performance.now() - t0) / 1000).slice(-3); emit();
      return r.choices[0].message.content;
    });
    busy = job.catch(() => {});
    let raw;
    try { raw = await job; } catch (e) { lastError = String(e && e.message || e); emit(); return null; }
    const text = vet(raw, facts, question);
    return text ? { text, model: modelKey } : null;
  }

  root.KIAI = { MODELS, supported, status, onStatus: fn => { listeners.push(fn); fn(status()); }, isDownloaded, load, unload, remove, answerFor, vet, _prompt: prompt,
    // For tests only: stand in a fake engine with the same chat.completions.create shape.
    _test: { setEngine(e, key) { engine = e; modelKey = key || 'balanced'; state = e ? 'ready' : 'off'; emit(); } } };
})(typeof window !== 'undefined' ? window : globalThis);
