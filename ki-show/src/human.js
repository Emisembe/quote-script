/*
 * Optional human-sounding voices for the Reading Room: Kokoro, a small neural text-to-speech
 * model that runs inside the browser. The library (kokoro-js) is embedded in this file as
 * dormant text. The speech runtime and the voice model are downloaded once, the first time the
 * owner switches human voices on, and stored in the browser, so after that they work offline.
 *
 * synth(text, voice, speed) returns { samples: Float32Array, rate }. voice.js plays it, moves the
 * host's mouth and the captions with it, and falls back to the browser voice on any problem.
 */
(function (root) {
  'use strict';
  const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
  const RUNTIME = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/';
  const RUNTIME_FILES = ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm'];
  const RUNTIME_CACHE = 'reading-room-voice-runtime';
  // Best-sounding voices first. Accents are British (b) or American (a); Kokoro has no African
  // or Asian English voices yet.
  const VOICES = [
    { id: 'bf_emma', name: 'Emma', gender: 'f', accent: 'British' }, { id: 'af_heart', name: 'Heart', gender: 'f', accent: 'American' },
    { id: 'af_bella', name: 'Bella', gender: 'f', accent: 'American' }, { id: 'af_nicole', name: 'Nicole', gender: 'f', accent: 'American, soft' },
    { id: 'bf_isabella', name: 'Isabella', gender: 'f', accent: 'British' }, { id: 'af_sarah', name: 'Sarah', gender: 'f', accent: 'American' },
    { id: 'af_kore', name: 'Kore', gender: 'f', accent: 'American' }, { id: 'af_aoede', name: 'Aoede', gender: 'f', accent: 'American' },
    { id: 'bm_george', name: 'George', gender: 'm', accent: 'British' }, { id: 'bm_fable', name: 'Fable', gender: 'm', accent: 'British' },
    { id: 'am_michael', name: 'Michael', gender: 'm', accent: 'American' }, { id: 'am_fenrir', name: 'Fenrir', gender: 'm', accent: 'American' },
    { id: 'am_puck', name: 'Puck', gender: 'm', accent: 'American' }, { id: 'bm_lewis', name: 'Lewis', gender: 'm', accent: 'British' },
    { id: 'bm_daniel', name: 'Daniel', gender: 'm', accent: 'British' }
  ];
  // A suggested human voice for each character.
  const SUGGEST = { amara: 'af_heart', kwame: 'am_michael', charlotte: 'bf_emma', james: 'bm_george', mei: 'af_nicole', arjun: 'bm_fable', lady: 'bf_emma', guy: 'bm_george' };

  let tts = null, state = 'off', progress = 0, detail = '', lastError = '', fast = false, chain = Promise.resolve();
  const listeners = [];
  const status = () => ({ state, progress, detail, error: lastError, fast });
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) { /* ignore */ } });
  const supported = () => typeof window !== 'undefined' && 'caches' in window && typeof AudioContext !== 'undefined';
  const blobURL = (data, type) => URL.createObjectURL(new Blob([data], { type }));

  // The speech runtime: fetched once from the library's own download site, then kept.
  async function runtime(onBytes) {
    const cache = await caches.open(RUNTIME_CACHE), out = {};
    for (const name of RUNTIME_FILES) {
      let res = await cache.match(RUNTIME + name);
      if (!res) {
        const r = await fetch(RUNTIME + name);
        if (!r.ok) throw new Error('download failed: ' + name + ' ' + r.status);
        await cache.put(RUNTIME + name, r.clone());
        res = r;
      }
      const buf = await res.arrayBuffer(); onBytes && onBytes(buf.byteLength);
      out[name.endsWith('.wasm') ? 'wasm' : 'mjs'] = blobURL(buf, name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
    }
    return out;
  }
  const modelFile = f => `https://huggingface.co/${MODEL}/resolve/main/onnx/${f ? 'model.onnx' : 'model_quantized.onnx'}`;
  async function isDownloaded(useFast) {
    if (!supported()) return false;
    try {
      const rt = await caches.open(RUNTIME_CACHE), ok = await rt.match(RUNTIME + RUNTIME_FILES[1]);
      const tc = await caches.open('transformers-cache'), m = await tc.match(modelFile(useFast));
      return !!(ok && m);
    } catch (e) { return false; }
  }

  // Load the voices. "fast" uses the graphics card (bigger download, quicker speech).
  async function load(useFast) {
    if (!supported()) { state = 'unsupported'; emit(); throw new Error('This browser cannot play generated audio.'); }
    fast = !!(useFast && navigator.gpu);
    state = 'loading'; progress = 0; detail = 'Preparing'; lastError = ''; emit();
    try {
      const el = document.getElementById('kokoro-lib');
      if (!el) throw new Error('The voice library is not included in this copy of the show.');
      detail = 'Speech runtime'; emit();
      const files = await runtime();
      const K = await import(blobURL(el.textContent, 'text/javascript'));
      K.env.wasmPaths = { mjs: files.mjs, wasm: files.wasm };
      detail = 'Voice model'; emit();
      tts = await K.KokoroTTS.from_pretrained(MODEL, {
        dtype: fast ? 'fp32' : 'q8', device: fast ? 'webgpu' : 'wasm',
        progress_callback: p => { if (p && p.status === 'progress' && /onnx/.test(p.file || '')) { progress = Math.round(p.progress || 0); emit(); } }
      });
      state = 'ready'; progress = 100; detail = ''; emit();
    } catch (err) {
      tts = null; state = 'error'; lastError = String(err && err.message || err); emit(); throw err;
    }
  }
  function unload() { tts = null; state = 'off'; emit(); }
  async function remove() {
    unload();
    for (const name of [RUNTIME_CACHE, 'transformers-cache', 'kokoro-voices']) { try { await caches.delete(name); } catch (e) { /* ignore */ } }
    emit();
  }

  // One sentence of speech. Calls are queued so they never run at the same time.
  function synth(text, voice, speed) {
    if (!tts) return Promise.reject(new Error('Human voices are not loaded.'));
    const job = chain.then(async () => {
      const out = await tts.generate(text, { voice: voice || 'bf_emma', speed: Math.min(1.4, Math.max(0.7, speed || 1)) });
      return { samples: out.audio, rate: out.sampling_rate };
    });
    chain = job.catch(() => {});
    return job;
  }
  // Fetch and keep a voice now (each voice downloads once, a few hundred kilobytes).
  const prepare = voice => synth('Hello.', voice).then(() => true, () => false);

  root.KIHuman = { VOICES, SUGGEST, supported, status, onStatus: fn => { listeners.push(fn); fn(status()); }, isDownloaded, load, unload, remove, synth, prepare,
    ready: () => state === 'ready' && !!tts,
    // For tests only: a stand-in engine with the same generate() shape.
    _test: { setEngine(e) { tts = e; state = e ? 'ready' : 'off'; emit(); } } };
})(typeof window !== 'undefined' ? window : globalThis);
