/*
 * Speech engine for the KI hosts: browser voices (Web Speech API), voice-safe text,
 * sentence chunking, instant cancel, word events for lip sync, and a silent captions
 * mode for browsers or capture setups without voices.
 */
(function (root) {
  'use strict';
  const synth = root.speechSynthesis || null;

  // Preferred voices per character, best first: voices that match the character's background,
  // then natural voices of the same gender, then common system voices.
  const FEMALE = [/Emma/i, /Sonia/i, /Libby/i, /Ava\b/i, /Jenny/i, /Aria/i, /Natasha/i, /Google UK English Female/i, /Samantha/i, /Serena/i, /Zira/i, /\bfemale\b/i];
  const MALE = [/Andrew/i, /Ryan/i, /Brian/i, /\bGuy\b/i, /Christopher/i, /Davis/i, /William/i, /Google UK English Male/i, /Daniel/i, /David/i, /Mark\b/i, /\bmale\b/i];
  const PREF = {
    amara: [/Asilia/i, /Ezinne/i, /Leah/i, /Imani/i, ...FEMALE],
    kwame: [/Chilemba/i, /Abeo/i, /Luke/i, /Elimu/i, ...MALE],
    charlotte: [/Sonia/i, /Libby/i, /Maisie/i, /Hollie/i, /Bella/i, /Google UK English Female/i, /Serena/i, /Kate\b/i, ...FEMALE],
    james: [/Ryan/i, /Thomas/i, /Oliver/i, /Alfie/i, /Elliot/i, /Ethan/i, /Noah/i, /Google UK English Male/i, /Daniel/i, /Arthur/i, ...MALE],
    mei: [/Luna/i, /\bYan\b/i, /Rosa/i, /Neerja/i, /Tingting/i, ...FEMALE],
    arjun: [/Prabhat/i, /Rishi/i, /Wayne/i, /\bSam\b/i, /\bJames\b.*Philippines/i, ...MALE],
    lady: FEMALE, guy: MALE
  };

  // Browsers do not say whether a voice is a woman's or a man's, so we know them by name.
  // Covers Microsoft Edge (Natural and desktop), Google, Apple and common Android voices.
  const WOMEN = 'Aria Jenny Ana Michelle Ava Emma Sonia Libby Maisie Hollie Bella Abbi Olivia Natasha Annette Carly Elsie Freya Joanne Kim Tina Clara Yan Neerja Emily Asilia Ezinne Rosa Luna Imani Leah Molly Jane Nancy Sara Amber Ashley Cora Elizabeth Monica Zira Hazel Susan Catherine Heera Linda Samantha Karen Moira Tessa Veena Fiona Victoria Allison Kate Serena Nicky Zoe Martha Flo Sandy Shelley Grandma Kathy Vicki Princess Agnes Joana Isha Sangeeta Kajal Aditi Raveena Salli Joanna Kendra Kimberly Ivy Amy Nicole Ayanda Aoife Niamh Ruth Danielle Jessa Kylie Sienna Avery Coral Evelyn Lily Mia Sophia Chloe Grace'.split(' ');
  const MEN = 'Guy Andrew Brian Christopher Eric Roger Steffan Davis Jason Tony Brandon Jacob Ryan Thomas Alfie Elliot Ethan Noah Oliver William Darren Duncan Ken Neil Tim Liam Sam Prabhat Connor Chilemba Abeo James Wayne Elimu Luke Mitchell Kai David Mark George Ravi Richard Sean Rishi Daniel Alex Fred Tom Aaron Arthur Gordon Lee Evan Nathan Reed Rocko Eddy Grandpa Ralph Albert Junior Matthew Joey Justin Kevin Russell Geraint Stephen Gregory Arnav Aarav Kunal Henry Harry Jack Josh Adam Ben Dan Mike'.split(' ');
  const W = new Set(WOMEN.map(x => x.toLowerCase())), M = new Set(MEN.map(x => x.toLowerCase()));
  // 'f', 'm' or '' (not known: test it with "Test voice").
  function gender(v) {
    if (!v) return '';
    const n = v.name;
    if (/\bfemale\b|\bwoman\b/i.test(n)) return 'f';
    if (/\bmale\b|\bman\b/i.test(n)) return 'm';
    if (/^Google US English$/i.test(n)) return 'f';
    const first = n.replace(/^(Microsoft|Google|Apple|Amazon)\s+/i, '').split(/[\s(,-]+/)[0].toLowerCase();
    return W.has(first) ? 'f' : M.has(first) ? 'm' : '';
  }
  const GENDER_OF = { amara: 'f', charlotte: 'f', mei: 'f', lady: 'f', kwame: 'm', james: 'm', arjun: 'm', guy: 'm' };

  let voiceList = [];

  const listeners = [];
  function loadVoices() {
    if (!synth) return;
    voiceList = synth.getVoices().slice().sort((a, b) => (a.lang.startsWith('en') ? 0 : 1) - (b.lang.startsWith('en') ? 0 : 1) || a.name.localeCompare(b.name));
    listeners.forEach(fn => fn(voiceList));
  }
  if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices); }

  function onVoices(fn) { listeners.push(fn); if (voiceList.length) fn(voiceList); }
  function voices() { return voiceList; }
  // Best default voice for a character (see PREF): the most natural voice first, then the
  // preferred names in order, avoiding the other host's voice when possible.
  function pickDefault(kind, avoid) {
    const en = voiceList.filter(v => /^en/i.test(v.lang) && v.voiceURI !== avoid);
    for (const tier of ['natural', 'good', 'basic']) {
      const pool = en.filter(v => quality(v) === tier);
      for (const re of PREF[kind] || PREF.lady) { const v = pool.find(x => re.test(x.name)); if (v) return v.voiceURI; }
    }
    // Nothing from the list: any natural voice of the same gender, then any of that gender.
    const g = GENDER_OF[kind] || 'f';
    const other = en.find(v => quality(v) === 'natural' && gender(v) === g) || en.find(v => gender(v) === g) || en.find(v => quality(v) === 'natural') || en[0] || voiceList[0];
    return other ? other.voiceURI : '';
  }
  const byURI = uri => voiceList.find(v => v.voiceURI === uri) || null;

  // Voice quality. Neural "Natural" voices (Edge, Apple Premium and Enhanced) sound close to human;
  // Google's online voices are decent; local "Desktop" and similar system voices sound robotic.
  function quality(v) {
    if (!v) return 'basic';
    if (/Natural|Neural|Premium|Enhanced|Siri|Online/i.test(v.name)) return 'natural';
    if (/Google/i.test(v.name) || v.localService === false) return 'good';
    return 'basic';
  }

  // Make text safe and natural for text-to-speech: no emojis, markdown or symbols read aloud.
  function sanitize(text) {
    let t = String(text || '');
    t = t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')                   // markdown links
      .replace(/https?:\/\/\S+/g, 'the link')
      .replace(/[*_`#>~|]+/g, ' ')                                    // markdown symbols
      .replace(/^\s*[-•]\s+/gm, '')                                    // bullets
      .replace(/([^.!?:;,\s])[ \t]*\n+/g, '$1.\n')                    // a line break is a sentence break
      .replace(/\s*\n+\s*/g, ' ')
      .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
      .replace(/[☀-➿⬀-⯿\u{1F000}-\u{1FAFF}]/gu, '') // astrology glyphs, arrows, dingbats
      .replace(/(\d+)\s*\/\s*100\b/g, '$1 out of 100')
      .replace(/(\d+)\s*%/g, '$1 percent')
      .replace(/(\d+)\s*°\s*(\d+)?\s*′?/g, (m, d, mi) => `${d} degrees${mi ? ' ' + mi + ' minutes' : ''}`)
      .replace(/\s*&\s*/g, ' and ')
      .replace(/\s*[→⇒]\s*/g, ', then ')
      .replace(/\s+[–—]\s+|[–—]/g, ', ')
      .replace(/\s*·\s*/g, ', ')
      .replace(/…/g, '...')
      .replace(/\be\.g\.\s*/gi, 'for example ')
      .replace(/\bi\.e\.\s*/gi, 'that is ')
      .replace(/\bvs\.?\s/gi, 'versus ')
      .replace(/(\w)\/(\w)/g, '$1 or $2')
      .replace(/\s*\+\s*/g, ' plus ')
      .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
      .replace(/[()[\]{}<>]/g, ', ')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/([,;:])\s*([,;:])+/g, '$1')
      .replace(/,\s*\./g, '.')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (t && !/[.!?]["']?$/.test(t)) t += '.';
    return t;
  }

  // Split into sentences and keep each chunk short: Chrome cuts off long utterances.
  function chunks(text, max = 210) {
    const sentences = text.match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g) || [text];
    const out = [];
    sentences.forEach(s => {
      s = s.trim(); if (!s) return;
      while (s.length > max) {
        const cut = Math.max(s.lastIndexOf(', ', max), s.lastIndexOf('; ', max), s.lastIndexOf(' ', max));
        const at = cut > 40 ? cut + 1 : max;
        out.push(s.slice(0, at).trim()); s = s.slice(at).trim();
      }
      if (s) out.push(s);
    });
    return out;
  }

  let generation = 0;          // bumps on cancel; running speech checks it
  let silent = !synth;
  let silentPace = 1;          // speed multiplier for silent captions (tests use a high value)
  let paused = false;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // Speak one chunk with a real voice. Resolves true when finished, false when cancelled.
  function speakChunk(chunk, opts, gen) {
    return new Promise((resolve, reject) => {
      if (gen !== generation) return resolve(false);
      const u = new SpeechSynthesisUtterance(chunk);
      const v = byURI(opts.voiceURI); if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = opts.rate ?? 1; u.pitch = opts.pitch ?? 1; u.volume = opts.volume ?? 1;
      let done = false;
      const finish = ok => { if (done) return; done = true; clearInterval(guard); resolve(ok && gen === generation); };
      u.onboundary = e => {
        if (e.name && e.name !== 'word') return;
        const word = chunk.slice(e.charIndex, e.charIndex + (e.charLength || (chunk.slice(e.charIndex).match(/^\S+/) || [''])[0].length));
        opts.onWord && opts.onWord(word, e.charIndex, chunk);
      };
      u.onstart = () => opts.onChunk && opts.onChunk(chunk);
      u.onend = () => finish(true);
      // A real failure (for example an online voice while offline) is reported, so the sentence is shown as captions.
      u.onerror = e => {
        if (e.error === 'interrupted' || e.error === 'canceled') return finish(false);
        if (done) return; done = true; clearInterval(guard); reject(new Error('voice-' + (e.error || 'failed')));
      };
      // Some engines never fire onend: give up after a generous estimate.
      const limit = Date.now() + 4000 + chunk.length * 160 / (opts.rate || 1);
      let limit2 = limit;
      const guard = setInterval(() => { if (paused) limit2 += 250; if (gen !== generation) finish(false); else if (Date.now() > limit2 && !synth.speaking) finish(true); }, 250);
      synth.speak(u);
    });
  }

  // Human voices (Kokoro, see human.js): the sentence is generated as audio and played here, and
  // the words are spread over the audio so captions and the host's mouth follow the speech.
  let actx = null, current = null;
  const isHuman = uri => typeof uri === 'string' && uri.startsWith('human:');
  const humanReady = () => !!(root.KIHuman && root.KIHuman.ready());
  async function humanChunk(chunk, job, opts, gen) {
    const { samples, rate } = await job;
    if (gen !== generation) return false;
    actx = actx || new AudioContext();
    if (actx.state === 'suspended' && !paused) { try { await Promise.race([actx.resume(), wait(1500)]); } catch (e) { /* ignore */ } }
    // The browser blocked sound (no click yet): let the backup voice read this sentence.
    if (actx.state !== 'running' && !paused) throw new Error('audio blocked by the browser');
    const buf = actx.createBuffer(1, samples.length, rate); buf.copyToChannel(samples, 0);
    const src = actx.createBufferSource(); src.buffer = buf;
    const gain = actx.createGain(); gain.gain.value = opts.volume ?? 1; src.connect(gain).connect(actx.destination);
    const words = [...chunk.matchAll(/\S+/g)];
    const weights = words.map(m => 1 + m[0].replace(/[^a-z0-9]/gi, '').length + (/[.!?]$/.test(m[0]) ? 3 : /[,;:]$/.test(m[0]) ? 2 : 0));
    const total = weights.reduce((a, b) => a + b, 0) || 1, dur = buf.duration;
    let acc = 0; const times = weights.map(w => { const t = 0.05 + (acc / total) * dur * 0.94; acc += w; return t; });
    opts.onChunk && opts.onChunk(chunk);
    let ended = false; src.onended = () => { ended = true; };
    current = src; const start = actx.currentTime; src.start();
    let wi = 0;
    while (!ended) {
      if (gen !== generation) { try { src.stop(); } catch (e) { /* ignore */ } current = null; return false; }
      const t = actx.currentTime - start;
      while (wi < words.length && t >= times[wi]) { opts.onWord && opts.onWord(words[wi][0], words[wi].index, chunk); wi++; }
      await wait(30);
    }
    current = null;
    return gen === generation;
  }

  // Captions-only speech: words appear at a natural reading pace, with mouth movement.
  async function silentChunk(chunk, opts, gen) {
    opts.onChunk && opts.onChunk(chunk);
    const words = chunk.split(/\s+/);
    let idx = 0;
    for (const w of words) {
      while (paused && gen === generation) await wait(100);
      if (gen !== generation) return false;
      opts.onWord && opts.onWord(w, chunk.indexOf(w, idx), chunk);
      idx += w.length + 1;
      const base = (60000 / 165) / (opts.rate || 1);
      await wait((base * (0.6 + Math.min(w.length, 10) * 0.06) + (/[.!?]$/.test(w) ? 260 : /[,;:]$/.test(w) ? 140 : 0)) / silentPace);
    }
    return gen === generation;
  }

  // Speak text; resolves 'done' or 'cancelled'.
  async function speak(text, opts = {}) {
    const gen = generation;
    const clean = sanitize(text);
    if (!clean) return 'done';
    opts.onStart && opts.onStart(clean);
    const list = chunks(clean);
    // A human voice that is not loaded (offline before its first download) uses the browser voice.
    const human = isHuman(opts.voiceURI) && humanReady() && !silent, humanVoice = human ? opts.voiceURI.slice(6) : null;
    if (isHuman(opts.voiceURI) && !human) opts.voiceURI = opts.fallbackVoiceURI || '';
    const make = c => { const j = root.KIHuman.synth(c, humanVoice, opts.rate); j.catch(() => {}); return j; };
    let ahead = null;
    for (let ci = 0; ci < list.length; ci++) {
      const c = list[ci];
      // No voices installed (or still none loaded): fall back to captions so the show never stalls.
      let ok;
      try {
        if (human) { const job = ahead || make(c); ahead = ci + 1 < list.length ? make(list[ci + 1]) : null; ok = await humanChunk(c, job, opts, gen); }
        else ok = silent || !synth || !voiceList.length ? await silentChunk(c, opts, gen) : await speakChunk(c, opts, gen);
      }
      catch (err) {
        // A human voice that fails falls back to the browser voice; any voice that fails falls back to captions.
        if (human && synth && voiceList.length && opts.fallbackVoiceURI) {
          console.warn('Human voice failed, using the browser voice for this sentence:', err); opts.onHumanError && opts.onHumanError(err);
          try { ok = await speakChunk(c, { ...opts, voiceURI: opts.fallbackVoiceURI }, gen); } catch (e2) { ok = await silentChunk(c, opts, gen); }
        } else { console.warn('Voice failed, showing this sentence as captions:', err); opts.onVoiceError && opts.onVoiceError(err); ok = await silentChunk(c, opts, gen); }
      }
      if (!ok || gen !== generation) { opts.onEnd && opts.onEnd(false); return 'cancelled'; }
      // A short, slightly varied breath between sentences makes the delivery less mechanical.
      if ((human || !captionsOnly()) && /[.!?]["']?$/.test(c)) { await wait(140 + Math.random() * 140); if (gen !== generation) { opts.onEnd && opts.onEnd(false); return 'cancelled'; } }
      // Something wants the floor (a button pressed mid-reading): stop at the end of this
      // sentence and hand back the rest, so the reading can carry on from here afterwards.
      if (ci < list.length - 1 && opts.shouldYield && opts.shouldYield()) { opts.rest = list.slice(ci + 1).join(' '); opts.onEnd && opts.onEnd(false); return 'yield'; }
    }
    opts.onEnd && opts.onEnd(true);
    return 'done';
  }

  const captionsOnly = () => silent || !synth || !voiceList.length;

  // Stop everything immediately.
  function cancel() {
    generation++; paused = false;
    if (current) { try { current.stop(); } catch (e) { /* ignore */ } current = null; }
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    if (synth) synth.cancel();
  }
  function setPaused(v) {
    paused = !!v;
    if (actx) { if (paused) actx.suspend().catch(() => {}); else actx.resume().catch(() => {}); }
    if (synth && !silent) { if (paused) synth.pause(); else synth.resume(); }
  }
  // Pause that can be cancelled (used for paced beats).
  async function pause(ms) {
    const gen = generation;
    let left = ms;
    while (left > 0) { if (gen !== generation) return 'cancelled'; await wait(100); if (!paused) left -= 100; }
    return 'done';
  }

  root.KIVoice = {
    supported: !!synth, onVoices, voices, pickDefault, quality, gender, isHuman, sanitize, chunks, speak, cancel, pause,
    get generation() { return generation; },
    get silent() { return captionsOnly(); }, setSilent(v) { silent = !!v; },
    get paused() { return paused; }, setPaused,
    setSilentPace(v) { silentPace = v || 1; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
