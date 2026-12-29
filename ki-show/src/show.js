/*
 * Reading Room: queue ("Wait & Pick"), host voices, speaker modes, the reading flow
 * with paced beats and co-host reactions, captions, stage visuals and shortcuts.
 */
(function () {
  'use strict';
  const V = window.KIVoice, H = window.KIHosts, R = window.KIReadings, KC = window.KICards, E = window.ChartEngine, CN = window.ChartConnect, CITY = window.ChartCities;
  let stageWin = null;
  const $ = s => document.querySelector(s) || (stageWin && !stageWin.closed ? stageWin.document.querySelector(s) : null);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- storage ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ki:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ki:' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  const DEFAULTS = {
    title: 'Reading Room', tagline: 'Love · Pairing · Reflection', speaker: 'cohost',
    stage: 'both', depth: 'standard', hold: true, beats: true, beatLen: 3, react: true, prompts: true, auto: false, reminder: true, captions: true, silent: false,
    // Two seats on stage ("lady" = left seat, "guy" = right seat), each with a character from the cast.
    hosts: { lady: { character: 'amara', name: 'Amara', voice: '', rate: 0.95, pitch: 1, volume: 1 }, guy: { character: 'kwame', name: 'Kwame', voice: '', rate: 0.93, pitch: 1, volume: 1 } }
  };
  const saved = store.get('settings', {});
  const S = { ...DEFAULTS, ...saved, hosts: { lady: { ...DEFAULTS.hosts.lady, ...(saved.hosts || {}).lady }, guy: { ...DEFAULTS.hosts.guy, ...(saved.hosts || {}).guy } } };
  // Earlier versions were called "KI Reading Room" and shifted pitch, which makes natural voices sound artificial.
  if (S.title === 'KI Reading Room') S.title = 'Reading Room';
  if (!S.hosts.lady.character) S.hosts.lady.character = 'amara';
  if (!S.hosts.guy.character) S.hosts.guy.character = 'kwame';
  if (S.hosts.lady.pitch === 1.05) S.hosts.lady.pitch = 1;
  if (S.hosts.guy.pitch === 0.95) S.hosts.guy.pitch = 1;
  const saveSettings = () => store.set('settings', S);
  let queue = store.get('queue', []);
  const saveQueue = () => store.set('queue', queue);
  let readCount = 0, leadToggle = 0, lastTitle = '', lastEnd = 0;

  // ---------- hosts ----------
  const castOf = id => H.CAST.find(c => c.id === id) || H.CAST[0];
  if (!S.look) S.look = 'illustrated';
  if (!S.ai) S.ai = { use: false, model: 'balanced' };
  const drawHost = seat => H.create($('#host-' + seat), S.hosts[seat].character, { style: S.look });
  const hosts = { lady: drawHost('lady'), guy: drawHost('guy') };
  H.start();
  const other = k => (k === 'lady' ? 'guy' : 'lady');

  // ---------- status, toast, clock ----------
  const status = t => { $('#status').textContent = t; };
  let toastTimer;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2400); }
  const tick = () => { $('#clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  tick(); setInterval(tick, 15000);

  // ---------- captions ----------
  // Broadcast-style captions: the sentence is shown in pages of about 16 words, so it
  // never takes more than two lines, with the current word highlighted.
  const PAGE = 16;
  let capWords = [], capHost = '', capPage = -1;
  function captionChunk(hostKey, chunk) {
    let pos = 0; capHost = hostKey; capPage = -1;
    capWords = chunk.split(/\s+/).map(w => { const start = chunk.indexOf(w, pos); pos = start + w.length; return { w, start }; });
    showCaptionPage(0, -1);
  }
  function showCaptionPage(page, idx) {
    if (page !== capPage) {
      capPage = page;
      const words = capWords.slice(page * PAGE, page * PAGE + PAGE);
      $('#caption').innerHTML = `<p><span class="who ${capHost}">${esc(S.hosts[capHost].name)}</span>${words.map((x, i) => `<span class="w todo" data-i="${page * PAGE + i}">${esc(x.w)}</span>`).join(' ')}</p>`;
    }
    $('#caption').querySelectorAll('.w').forEach(el => { const i = +el.dataset.i; el.className = 'w ' + (i < idx ? 'said' : i === idx ? 'now' : 'todo'); });
  }
  function captionWord(charIndex) {
    const idx = capWords.findIndex((x, i) => charIndex >= x.start && (i === capWords.length - 1 || charIndex < capWords[i + 1].start));
    if (idx >= 0) showCaptionPage(Math.floor(idx / PAGE), idx);
  }
  const clearCaption = () => { $('#caption').innerHTML = ''; };

  // ---------- speaking ----------
  let stopAll = false, skipLayer = false, busy = false, voiceWarned = false, humanWarned = false;
  function setSpeaker(key) {
    ['lady', 'guy'].forEach(k => {
      $('#frame-' + k).classList.toggle('is-speaking', k === key);
      $('#frame-' + k).classList.toggle('quiet', !!key && k !== key);
      hosts[k].setSpeaking(k === key);
    });
  }
  async function say(hostKey, text, logLabel, ctl) {
    if (stopAll || !text) return 'cancelled';
    const h = S.hosts[hostKey];
    hosts[hostKey].setRate(h.rate);
    if (!(ctl && ctl.noLog)) logLine(hostKey, text, logLabel);
    const opts = {
      shouldYield: ctl && ctl.yieldable ? () => interrupts.length > 0 && !stopAll : undefined,
      voiceURI: h.voice, fallbackVoiceURI: V.isHuman(h.fallbackVoice) ? '' : (h.fallbackVoice || V.pickDefault(h.character)), rate: h.rate, pitch: h.pitch, volume: h.volume,
      onHumanError: () => { if (!humanWarned) { humanWarned = true; toast(`${h.name}'s human voice had a problem, so the backup voice is reading for now.`); } },
      onStart: () => setSpeaker(hostKey),
      onChunk: c => captionChunk(hostKey, c),
      onWord: (w, i) => { hosts[hostKey].word(w); captionWord(i); },
      onVoiceError: () => { if (!voiceWarned) { voiceWarned = true; toast(`${h.name}'s voice is not available (offline?). Showing captions instead.`); status('Voice unavailable: captions only'); } }
    };
    const res = await V.speak(text, opts);
    if (ctl) ctl.rest = opts.rest;
    setSpeaker(null);
    return res;
  }
  let inBeat = false;
  async function beat(seconds) {
    const el = $('#beat'), ring = el.querySelector('.beat-ring');
    el.hidden = false; inBeat = true;
    ring.style.transition = 'none'; ring.style.strokeDashoffset = '0';
    requestAnimationFrame(() => { ring.style.transition = `stroke-dashoffset ${seconds}s linear`; ring.style.strokeDashoffset = '276.5'; });
    const r = await V.pause(seconds * 1000);
    el.hidden = true; inBeat = false;
    return r;
  }

  // Which host reads each layer, by speaker mode.
  function castFor(sectionCount) {
    if (S.stage !== 'both') return { lead: S.stage, partner: S.stage, layers: Array(sectionCount).fill(S.stage) };
    const lead = S.speaker === 'guy' ? 'guy' : S.speaker === 'lady' ? 'lady' : (leadToggle % 2 ? 'guy' : 'lady');
    const partner = S.speaker === 'lady' || S.speaker === 'guy' ? lead : other(lead);
    const layers = Array.from({ length: sectionCount }, (_, i) => S.speaker === 'alternate' ? (i % 2 ? partner : lead) : S.speaker === 'cohost' && i === sectionCount - 1 ? partner : lead);
    return { lead, partner, layers };
  }

  // ---------- stage visuals ----------
  const EL_COLOR = { fire: '#E0703A', earth: '#C9A227', air: '#7FB7E6', water: '#2FB3A1' };
  function renderIdle() {
    $('#center').innerHTML = `<div class="idle-card"><div class="ring">KI</div><b>${esc(S.title)}</b><p>Drop your name and birthdate in the chat for a reading, or two names for a pairing.</p></div>`;
    $('#lower-third').hidden = true; renderLayers(null, -1); clearCaption();
  }
  function renderVisual(rd) {
    const v = rd.visual || {};
    if (v.type === 'person') {
      const s = E.SIGNS.find(x => x.name === v.sun);
      $('#center').innerHTML = `<div><div class="emblem" style="--el:${EL_COLOR[s.element]}"><span class="glyph">${s.glyph}&#xFE0E;</span><span class="sign">${esc(s.name)}</span></div><div class="vis-title">${esc(rd.title)}</div><div class="vis-sub">${esc(s.element)} · ${esc(s.mode)}</div></div>`;
    } else if (v.type === 'pair') {
      const C = 2 * Math.PI * 42, top = v.areas.slice().sort((a, b) => b.score - a.score).slice(0, 3);
      $('#center').innerHTML = `<div style="display:grid;justify-items:center"><svg class="score-ring" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/><circle class="fg" cx="50" cy="50" r="42" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}"/><text x="50" y="46">${v.score}</text><text class="lbl" x="50" y="66">${esc(v.label.toUpperCase())}</text></svg>
        <div class="mini-areas">${top.map(a => `<div><span>${esc(a.name)}</span><i style="--w:${a.score}%"></i><span>${a.score}</span></div>`).join('')}</div></div>`;
      requestAnimationFrame(() => { const fg = $('#center .fg'); if (fg) fg.style.strokeDashoffset = (C * (1 - v.score / 100)).toFixed(1); });
    } else if (v.type === 'card') {
      $('#center').innerHTML = `<div class="card-wrap">${KC.cardSVG(v.card)}<div class="vis-title">${esc(v.card.name)}</div><div class="vis-sub">${esc(v.card.key)}</div></div>`;
    }
    $('#lt-title').textContent = rd.title; $('#lt-sub').textContent = rd.subtitle || '';
    $('#lower-third').hidden = false;
  }
  function renderLayers(rd, active) {
    const SHORT = ['Surface', 'Deeper', 'Insight', 'Reflect'];
    $('#layers').innerHTML = rd ? rd.sections.map((s, i) => `<span class="${i < active ? 'done' : i === active ? 'on' : ''}" title="${esc(s.label)}"><i></i>${SHORT[i] || esc(s.label)}</span>`).join('') : '';
    $('#lt-section').textContent = rd && rd.sections[active] ? rd.sections[active].label : rd && active >= rd.sections.length ? 'Complete' : '';
  }
  function renderUpNext() {
    const next = queue.filter(q => q.status === 'waiting').slice(0, 4).map(q => q.entry.type === 'card' && q.entry.name ? q.entry.name : q.label.split(' · ')[0]);
    $('#upnext').innerHTML = next.length ? `<b>Up next</b>${esc(next.join('  ·  '))}` : '';
  }

  // ---------- script log ----------
  let scriptHTML = [];
  function logLine(hostKey, text, label) {
    if (label) scriptHTML.push(`<h4>${esc(label)}</h4>`);
    scriptHTML.push(`<p><b>${esc(S.hosts[hostKey].name)}:</b> ${esc(V.sanitize(text))}</p>`);
    const el = $('#script'); el.innerHTML = scriptHTML.join(''); el.scrollTop = el.scrollHeight;
  }

  // ---------- interruptions and host talk ----------
  // A button pressed during a reading waits for the end of the current sentence. The other host
  // (or the same one, if alone on stage) handles it, then the reader explains the way back and
  // carries on from exactly where they stopped. Pressed between readings, it is said straight away.
  const interrupts = [];
  let ctx = null, breakOn = false, talkToggle = 0;
  const TALK_LABEL = { hold: 'Ask chat to wait', next: 'Call for next', join: 'How to join', pair: 'Pair invite', engage: 'Engage chat', thanks: 'Thank chat', brb: 'Short break', say: 'Your message' };
  const spokenName = rd => rd.kind === 'question' && !/\w/.test(rd.title.replace(/question from chat/i, '')) ? 'the question from the chat' : rd.title.split(' · ')[0];
  function interrupt(it) {
    if (!busy) { runTalk(it); return; }
    if (!ctx) { toast('One moment, the hosts are speaking. Try again when they finish.'); return; }
    interrupts.push(it);
    status(`Next: ${TALK_LABEL[it.key]}, after this sentence`);
    toast(`${TALK_LABEL[it.key]}: after this sentence`);
    if (inBeat) V.cancel();
  }
  // Who speaks for a host-talk moment: a named seat, else the helper (mid-reading) or alternating hosts.
  function talkHost(choice, helper) {
    if (S.stage !== 'both') return S.stage;
    if (choice === 'lady' || choice === 'guy') return choice;
    if (helper) return helper;
    if (S.speaker === 'lady' || S.speaker === 'guy') return S.speaker;
    return talkToggle++ % 2 ? 'guy' : 'lady';
  }
  async function shortBreak() {
    breakOn = true; $('#brb').hidden = false;
    $('#btn-pause').textContent = 'Resume'; $('#btn-pause').classList.add('on');
    status('Short break · press Resume (P) to come back');
    while (breakOn && !stopAll) await new Promise(r => setTimeout(r, 200));
    breakOn = false; $('#brb').hidden = true;
    $('#btn-pause').textContent = 'Pause'; $('#btn-pause').classList.remove('on');
  }
  async function performTalk(it, helper, guest) {
    const who = talkHost(it.host, helper);
    if (it.key === 'say') return say(who, it.text, 'Host message');
    if (it.key === 'brb') { await say(who, R.line('brb')); if (!stopAll) await shortBreak(); if (!stopAll) await say(who, R.line('welcomeBack')); return; }
    const key = it.key === 'hold' ? (guest ? 'holdMid' : 'hold') : it.key === 'next' ? (guest ? 'nextMid' : 'next') : it.key === 'pair' ? 'pairInvite' : it.key;
    return say(who, R.line(key, { name: guest || 'our next guest' }), TALK_LABEL[it.key]);
  }
  // Between readings: say it now.
  async function runTalk(it) {
    busy = true; stopAll = false;
    try { await performTalk(it, null, null); } finally { clearCaption(); setSpeaker(null); busy = false; stopAll = false; status('Ready'); }
  }
  // During a reading: handle everything waiting, then lead back into the reading.
  async function handleInterrupts() {
    if (!ctx || !interrupts.length || ctx.handling) return;
    ctx.handling = true;
    const { rd } = ctx, reader = ctx.who, helper = S.stage === 'both' ? other(reader) : reader, name = spokenName(rd);
    while (interrupts.length && !stopAll) await performTalk(interrupts.shift(), helper, name);
    if (!stopAll && !ctx.done) {
      const sec = ctx.layer >= 0 ? rd.sections[ctx.layer] : null;
      await say(reader, sec ? R.line('resume', { name, layer: sec.label.toLowerCase() + ' layer' }) : R.line('resumeStart', { name }));
    }
    ctx.handling = false;
    if (!stopAll) status(`Reading: ${rd.title}`);
  }
  // Read one line of the reading; if interrupted, handle it and continue from the next sentence.
  async function sayLine(who, text, label) {
    let rest = text, lab = label, first = true;
    if (ctx) ctx.who = who;
    while (rest) {
      const ctl = { yieldable: true, noLog: !first };
      const r = await say(who, rest, lab, ctl); lab = null; first = false;
      if (r === 'yield') { await handleInterrupts(); rest = ctl.rest; continue; }
      if (r === 'done' && interrupts.length) await handleInterrupts();
      return r;
    }
    return 'done';
  }

  // ---------- the reading flow ----------
  async function runReading(item) {
    if (busy) return;
    try { await performReading(item); }
    catch (err) {
      // Never leave the show stuck mid-reading.
      console.error(err); V.cancel(); setSpeaker(null); clearCaption(); $('#beat').hidden = true; ctx = null; interrupts.length = 0;
      item.status = 'waiting'; saveQueue(); renderQueue(); busy = false; stopAll = false;
      status('Something went wrong with that reading. It is back in the queue.');
    }
  }
  async function performReading(item) {
    busy = true; stopAll = false;
    if (aiOn() && needsAI(item.entry)) {
      prefetchAI(); const job = aiJobs.get(item.id);
      if (job) { status('The offline AI is writing the answer…'); await Promise.race([job, V.pause(25000)]); }
    }
    let rd;
    try { rd = R.reading({ ...item.entry, depth: item.entry.depth || S.depth }); } catch (err) { console.error(err); toast('That entry could not be read. Check the date.'); busy = false; return; }
    item.status = 'reading'; saveQueue(); renderQueue();
    scriptHTML = [`<h4>${esc(rd.title)}</h4><p>${esc(rd.subtitle || '')}</p>`];
    if (item.entry.ai && !rd.safety) scriptHTML.push(`<p class="hint">The answer to the question was written by the offline AI (${esc(AI.MODELS[item.entry.ai.model] ? AI.MODELS[item.entry.ai.model].name : 'AI')} model) and checked before reading.</p>`);
    const cast = castFor(rd.sections.length);
    leadToggle++;
    renderVisual(rd); renderLayers(rd, -1);
    status(`Reading: ${rd.title}`);
    const name = spokenName(rd);
    ctx = { rd, cast, layer: -1, who: cast.lead, handling: false, done: false };
    // A safety answer starts quietly: no page-turn and no "chat, wait" line. Unnamed questions get no page-turn.
    const named = !/^the /.test(name);
    if (!rd.safety && named && lastTitle && Date.now() - lastEnd < 10 * 60 * 1000) await sayLine(cast.lead, R.line('handoff', { prev: lastTitle, next: name }));
    if (S.hold && rd.kind !== 'card' && !rd.safety) await sayLine(cast.partner, R.line('hold', { name }));
    await sayLine(cast.lead, rd.intro, 'Intro');
    for (let i = 0; i < rd.sections.length && !stopAll; i++) {
      skipLayer = false;
      renderLayers(rd, i);
      const sec = rd.sections[i], who = cast.layers[i];
      ctx.layer = i; ctx.who = who;
      let first = true;
      for (const ln of sec.lines) {
        const r = await sayLine(who, ln, first ? sec.label : null); first = false;
        if (stopAll || skipLayer || r === 'cancelled') break;
      }
      if (stopAll) break;
      // After a skip, go straight to the next layer: no reaction, prompt or beat.
      if (i < rd.sections.length - 1 && !skipLayer) {
        if (S.react && !rd.safety && S.stage === 'both' && S.speaker === 'cohost' && Math.random() < 0.75) { await sayLine(other(who), R.line('react')); ctx.who = who; }
        if (S.prompts && !rd.safety && i === 1) { await sayLine(cast.lead, R.line('beat')); ctx.who = who; }
        if (S.beats && !stopAll) { status(`Beat · ${rd.title}`); await beat(S.beatLen); status(`Reading: ${rd.title}`); if (interrupts.length) await handleInterrupts(); }
      }
    }
    ctx.done = true;
    if (!stopAll && item.entry.report) await sayLine(cast.partner, R.line('report', { name }));
    readCount++;
    if (!stopAll && S.reminder && readCount % 5 === 0) await sayLine(cast.partner, R.LINES.disclaimer);
    if (!stopAll && interrupts.length) await handleInterrupts();
    ctx = null; interrupts.length = 0;
    item.status = stopAll ? 'waiting' : 'done';
    saveQueue(); renderQueue();
    renderLayers(rd, stopAll ? -1 : rd.sections.length);
    clearCaption(); setSpeaker(null);
    busy = false;
    const wasStopped = stopAll; stopAll = false;
    if (!wasStopped) { lastTitle = named && !rd.safety ? name : ''; lastEnd = Date.now(); }
    status(wasStopped ? 'Stopped' : `Finished: ${rd.title}`);
    prefetchAI();
    if (!wasStopped && S.auto && queue.some(q => q.status === 'waiting')) { await V.pause(1500); if (!busy) readNext(); }
  }
  function readNext() {
    if (busy) { toast('A reading is in progress. Skip or Stop first.'); return; }
    const item = queue.find(q => q.status === 'waiting');
    if (!item) { toast('The queue is empty. Add a name, pair, question or card.'); return; }
    runReading(item);
  }
  function stop() { stopAll = true; interrupts.length = 0; breakOn = false; $('#brb').hidden = true; V.cancel(); setSpeaker(null); $('#beat').hidden = true; clearCaption(); $('#btn-pause').textContent = 'Pause'; status('Stopped'); }
  function skip() { if (!busy) return; skipLayer = true; V.cancel(); $('#beat').hidden = true; }
  function togglePause() { if (breakOn) { breakOn = false; status('Back from the break'); return; } V.setPaused(!V.paused); $('#btn-pause').textContent = V.paused ? 'Resume' : 'Pause'; $('#btn-pause').classList.toggle('on', V.paused); status(V.paused ? 'Paused' : 'Resumed'); }
  async function oneLiner(key, vars) {
    if (busy && ctx && (key === 'hold' || key === 'next')) { interrupt({ key }); return; }
    if (busy) { toast('Wait for the reading to finish, or Stop it first.'); return; }
    busy = true; stopAll = false;
    // The lead host opens and closes; in co-hosting mode the partner handles chat requests.
    const who = S.stage !== 'both' ? S.stage : S.speaker === 'guy' || (S.speaker === 'cohost' && (key === 'hold' || key === 'next')) ? 'guy' : 'lady';
    const solo = S.stage !== 'both';
    const text = key === 'open' && solo ? R.line('openSolo', { host: S.hosts[who].name })
      : key === 'open' || key === 'close' ? R.line(key, { lady: S.hosts.lady.name, guy: S.hosts.guy.name }) : R.line(key, vars || { name: 'the current guest' });
    await say(who, text);
    if (key === 'open' && !solo && S.speaker === 'cohost' && !stopAll) await say('guy', `And I am ${S.hosts.guy.name}. Let us begin.`);
    clearCaption(); busy = false; stopAll = false;
  }

  // ---------- reports ----------
  function openReport(entry) {
    try {
      const how = window.KIReport.open(entry, { title: S.title, hosts: S.stage === 'both' ? `${S.hosts.lady.name} and ${S.hosts.guy.name}` : S.hosts[S.stage].name });
      if (how === 'download') toast('Your browser blocked a new window, so the report was downloaded. Open it to print or save as PDF.');
    } catch (err) { console.error(err); toast('The report could not be created for this entry.'); }
  }

  // ---------- queue ----------
  const fmtDate = d => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return d; } };
  function labelFor(e) { return baseLabel(e) + (e.depth === 'deep' ? ' · deep' : '') + (e.report ? ' · report' : ''); }
  function baseLabel(e) {
    if (e.type === 'pair') return `${e.a.name} & ${e.b.name} · ${({ love: 'love', work: 'work', friendship: 'friends', family: 'family', conflict: 'conflict' })[e.mode] || 'love'}`;
    if (e.type === 'card') return `Card${e.name ? ' · ' + e.name : ''}${Number.isInteger(e.card) ? ' · ' + KC.CARDS[e.card].name : ''}`;
    if (e.type === 'question') return `${e.name || (e.person && e.person.name) || 'Question'} · ${e.question}`;
    const p = e.person; return `${p.name} · ${fmtDate(p.date)}${p.time ? ' ' + p.time : ''}`;
  }
  // ---------- offline AI answers ----------
  // Answers for questions in the queue are written in the background while earlier readings are
  // on air, so the AI never keeps the show waiting long.
  const AI = window.KIAI, aiJobs = new Map();
  const aiOn = () => !!(AI && S.ai.use && AI.status().state === 'ready');
  const needsAI = e => !!(e.question || (e.person && e.person.question)) && e.type !== 'pair' && e.type !== 'card' && !e.ai && !e.aiTried;
  function prefetchAI() {
    if (!aiOn()) return;
    queue.filter(q => q.status === 'waiting' && needsAI(q.entry) && !aiJobs.has(q.id)).slice(0, 3).forEach(item => {
      aiJobs.set(item.id, AI.answerFor(item.entry, { host: S.hosts.lady.name }).then(res => {
        item.entry.aiTried = true; if (res) item.entry.ai = res; saveQueue(); renderQueue(); return res;
      }).catch(() => { item.entry.aiTried = true; return null; }));
    });
  }
  function addEntry(entry, front) {
    const item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), entry, label: labelFor(entry), status: 'waiting' };
    if (front) { const i = queue.findIndex(q => q.status === 'waiting'); queue.splice(i < 0 ? queue.length : i, 0, item); } else queue.push(item);
    saveQueue(); renderQueue(); prefetchAI();
    return item;
  }
  function renderQueue() {
    const waiting = queue.filter(q => q.status === 'waiting').length;
    $('#queue-count').textContent = waiting ? `(${waiting} waiting)` : '';
    $('#queue').innerHTML = queue.length ? queue.map((q, i) => `<li class="${q.status}" data-id="${q.id}">
      <div class="q-main"><b>${esc(q.label.split(' · ')[0])}</b><span>${esc(q.label.split(' · ').slice(1).join(' · '))}${q.entry.ai ? ' · AI answer ready' : ''}${q.status === 'reading' ? ' · reading now' : q.status === 'done' ? ' · done' : ''}</span></div>
      <div class="q-tools">
        <button type="button" data-q="report" class="${q.entry.report ? 'wants' : ''}" title="Open the written report" aria-label="Open the report for ${esc(q.label)}">Report</button>
        <button type="button" data-q="read" title="Read this now" aria-label="Read ${esc(q.label)} now">&#9654;</button>
        <button type="button" data-q="up" title="Move up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>&#8593;</button>
        <button type="button" data-q="down" title="Move down" aria-label="Move down" ${i === queue.length - 1 ? 'disabled' : ''}>&#8595;</button>
        <button type="button" data-q="del" title="Remove" aria-label="Remove">&#10005;</button>
      </div></li>`).join('') : '<li class="empty">No entries yet. Add a name, a pair, a question or a card above.</li>';
    renderUpNext();
  }
  $('#queue').addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const id = b.closest('li').dataset.id, i = queue.findIndex(q => q.id === id); if (i < 0) return;
    const act = b.dataset.q;
    if (act === 'del') { if (queue[i].status === 'reading') { toast('Stop the reading before removing it.'); return; } queue.splice(i, 1); }
    if (act === 'up' && i > 0) [queue[i - 1], queue[i]] = [queue[i], queue[i - 1]];
    if (act === 'down' && i < queue.length - 1) [queue[i + 1], queue[i]] = [queue[i], queue[i + 1]];
    if (act === 'report') { openReport(queue[i].entry); return; }
    if (act === 'read') { if (busy) { toast('A reading is in progress. Skip or Stop first.'); return; } queue[i].status = 'waiting'; runReading(queue[i]); return; }
    saveQueue(); renderQueue();
  });
  $('#clear-done').addEventListener('click', () => { queue = queue.filter(q => q.status !== 'done'); saveQueue(); renderQueue(); });

  // ---------- entry form ----------
  let entryType = 'person';
  const mbtiOptions = () => `<option value="">Personality type (optional)</option>${Object.keys(CN.MBTI).map(t => `<option value="${t}">${t} · ${CN.MBTI[t].name}</option>`).join('')}`;
  const personFields = (p, legend) => `<fieldset class="sub-person"${legend ? '' : ' style="border:0;padding:0"'}>${legend ? `<legend>${legend}</legend>` : ''}
      <div class="row2"><label class="field">Name<input type="text" name="${p}name" placeholder="First name"></label><label class="field">Birthdate<input type="text" name="${p}date" placeholder="15.09.1990" inputmode="numeric"></label></div>
      <div class="row2"><label class="field">Birth time (optional)<input type="time" name="${p}time"></label><label class="field suggest">Birthplace (optional)<input type="text" name="${p}place" placeholder="City" data-place="${p}"><ul hidden></ul></label></div>
      <label class="field"><select name="${p}mbti" aria-label="Personality type">${mbtiOptions()}</select></label>
    </fieldset>`;
  function renderForm() {
    const f = $('#entry-form');
    const depthField = entryType === 'person' || entryType === 'question'
      ? `<label class="field">Depth<select name="depth"><option value="">Show default (${S.depth === 'deep' ? 'Deep' : 'Standard'})</option><option value="standard">Standard, about 3 to 4 minutes</option><option value="deep">Deep, about 6 to 7 minutes</option></select></label>` : '';
    const actions = `${depthField}<label class="check"><input type="checkbox" name="report"> Report requested (a written report to send them)</label>
      <div class="form-actions"><button class="btn" type="submit" name="add">Add to queue</button><button class="btn primary" type="submit" name="now" value="1">Read now</button></div>`;
    if (entryType === 'person') f.innerHTML = personFields('', '') + `<label class="field">Question (optional)<input type="text" name="question" placeholder="For example: What kind of partner suits me?"></label>` + actions;
    if (entryType === 'pair') f.innerHTML = personFields('a', 'Person one') + personFields('b', 'Person two') + `<label class="field">Reading type<select name="mode">${Object.entries(R.PAIR_MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>` + actions;
    if (entryType === 'question') f.innerHTML = `<label class="field">Question<input type="text" name="question" placeholder="Type the question from chat"></label><div class="row2"><label class="field">Name (optional)<input type="text" name="name"></label><label class="field">Birthdate (optional)<input type="text" name="date" placeholder="15.09.1990"></label></div><p class="hint">With a birthdate the answer uses their chart; without one, a card is drawn.</p>` + actions;
    if (entryType === 'card') f.innerHTML = `<div class="row2"><label class="field">Name (optional)<input type="text" name="name"></label><label class="field">Card<select name="card"><option value="">Draw at random</option>${KC.CARDS.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join('')}</select></label></div><label class="field">Birthdate (optional)<input type="text" name="date" placeholder="15.09.1990"></label><label class="field">Question (optional)<input type="text" name="question"></label><p class="hint">With a name and birthdate, the card is read for them personally (their Sun and Moon).</p>` + actions;
    f.querySelectorAll('[data-place]').forEach(attachPlace);
    $('#form-error').hidden = true;
  }
  $('#entry-type').addEventListener('click', e => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    entryType = b.dataset.type;
    $('#entry-type').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    renderForm();
  });
  // Offline birthplace search: fills coordinates and time zone.
  function attachPlace(input) {
    const list = input.parentElement.querySelector('ul');
    input.addEventListener('input', () => {
      delete input.dataset.lat;
      const res = input.value.trim().length >= 2 ? CITY.searchCities(input.value, 6) : [];
      list.innerHTML = res.map((c, i) => `<li data-i="${i}">${esc(c.name)}${c.region && c.region !== c.name ? ', ' + esc(c.region) : ''}, ${esc(c.country)}</li>`).join('');
      list.hidden = !res.length; list._res = res;
    });
    list.addEventListener('mousedown', e => {
      const li = e.target.closest('li'); if (!li) return; e.preventDefault();
      const c = list._res[+li.dataset.i];
      input.value = `${c.name}, ${c.country}`; input.dataset.lat = c.lat; input.dataset.lon = c.lon; input.dataset.tz = c.tz; list.hidden = true;
    });
    input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 150));
  }
  function readPerson(fd, p, required) {
    const name = (fd.get(p + 'name') || '').trim(), raw = (fd.get(p + 'date') || '').trim();
    if (!required && !name && !raw) return null;
    if (!name) throw new Error('Enter a name.');
    const date = R.parseDate(raw);
    if (!date) throw new Error(`Enter a valid birthdate for ${name}, for example 15.09.1990 or 1990-09-15.`);
    const place = $(`#entry-form [name="${p}place"]`);
    const out = { name, date, time: fd.get(p + 'time') || '', mbti: fd.get(p + 'mbti') || '' };
    if (place && place.dataset.lat) Object.assign(out, { place: place.value, lat: +place.dataset.lat, lon: +place.dataset.lon, tz: place.dataset.tz });
    return out;
  }
  $('#entry-form').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target), now = e.submitter && e.submitter.name === 'now';
    let entry;
    try {
      if (entryType === 'person') entry = { type: 'person', person: { ...readPerson(fd, '', true), question: (fd.get('question') || '').trim() } };
      if (entryType === 'pair') entry = { type: 'pair', mode: fd.get('mode'), a: readPerson(fd, 'a', true), b: readPerson(fd, 'b', true) };
      if (entryType === 'question') {
        const q = (fd.get('question') || '').trim(); if (!q) throw new Error('Type the question.');
        const name = (fd.get('name') || '').trim(), raw = (fd.get('date') || '').trim();
        const date = raw ? R.parseDate(raw) : null; if (raw && !date) throw new Error('That birthdate was not recognised. Try 15.09.1990.');
        entry = { type: 'question', question: q, name, person: date ? { name: name || 'our guest', date } : null };
      }
      if (entryType === 'card') {
        const name = (fd.get('name') || '').trim(), raw = (fd.get('date') || '').trim();
        const date = raw ? R.parseDate(raw) : null; if (raw && !date) throw new Error('That birthdate was not recognised. Try 15.09.1990.');
        entry = { type: 'card', name, question: (fd.get('question') || '').trim(), card: fd.get('card') === '' ? null : +fd.get('card') };
        if (date) entry.person = { name: name || 'our guest', date };
      }
    } catch (err) { const el = $('#form-error'); el.textContent = err.message; el.hidden = false; return; }
    if (fd.get('depth')) entry.depth = fd.get('depth');
    if (fd.get('report')) entry.report = true;
    const item = addEntry(entry, now);
    e.target.reset(); e.target.querySelectorAll('[data-place]').forEach(i => { delete i.dataset.lat; });
    $('#form-error').hidden = true;
    if (now) { if (busy) toast('Added to the front of the queue. It will be read next.'); else runReading(item); } else toast('Added to the queue');
  });
  $('#bulk-add').addEventListener('click', () => {
    const lines = $('#bulk').value.split('\n'); let ok = 0; const bad = [];
    lines.forEach(l => { if (!l.trim()) return; const e = R.parseLine(l); if (e && (e.type !== 'question' || e.question)) { addEntry(e); ok++; } else bad.push(l.trim()); });
    $('#bulk-note').textContent = `Added ${ok}.${bad.length ? ` Not understood: ${bad.join('; ')}` : ''}`;
    if (ok) $('#bulk').value = bad.join('\n');
  });

  // ---------- hosts tab ----------
  function renderHostSettings() {
    const voices = V.voices();
    // Voices grouped by quality, most natural first.
    // Voices grouped by woman / man to match the host, most natural first; each says which it is.
    const TIER = { natural: 'natural', good: 'good', basic: 'basic, robotic' };
    const nice = v => esc(v.name.replace(/^Microsoft\s+/, '').replace(/\s+Online\s+\(Natural\)/, '').replace(/\s+-\s+/, ', '));
    const GL = { f: 'Woman', m: 'Man', '': 'Not sure' };
    const opt = (v, sel) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === sel ? 'selected' : ''}>${GL[V.gender(v)]} · ${nice(v)} · ${TIER[V.quality(v)]}</option>`;
    const rank = v => ['natural', 'good', 'basic'].indexOf(V.quality(v));
    const HV = window.KIHuman, humanOn = !!(HV && HV.ready());
    const humanGroup = (sel, g) => {
      if (!HV || (!humanOn && !V.isHuman(sel))) return '';
      const list = HV.VOICES.slice().sort((a, b) => (a.gender === g ? 0 : 1) - (b.gender === g ? 0 : 1));
      return `<optgroup label="Human voices (Kokoro)${humanOn ? '' : ': not loaded, the backup voice is used'}">${list.map(v => `<option value="human:${v.id}" ${'human:' + v.id === sel ? 'selected' : ''}>${GL[v.gender]} · ${esc(v.name)}, ${esc(v.accent)} · human</option>`).join('')}</optgroup>`;
    };
    const opts = (sel, g) => humanGroup(sel, g) + browserOpts(sel, g);
    const browserOpts = (sel, g) => {
      if (!voices.length) return '<option value="">No voices found</option>';
      const og = g === 'f' ? 'm' : 'f';
      const groups = [[g, g === 'f' ? "Women's voices (matches this host)" : "Men's voices (matches this host)"], ['', 'Not sure: press Test voice to hear'], [og, og === 'f' ? "Women's voices" : "Men's voices"]];
      return groups.map(([gg, label]) => { const vs = voices.filter(v => V.gender(v) === gg).sort((a, b) => rank(a) - rank(b)); return vs.length ? `<optgroup label="${label}">${vs.map(v => opt(v, sel)).join('')}</optgroup>` : ''; }).join('');
    };
    const hostGender = k => (H.CAST.find(c => c.id === S.hosts[k].character) || { gender: k === 'lady' ? 'f' : 'm' }).gender;
    const mismatch = k => { const hv = V.isHuman(S.hosts[k].voice) && HV ? HV.VOICES.find(x => 'human:' + x.id === S.hosts[k].voice) : null;
      const v = hv ? { name: hv.name } : voices.find(x => x.voiceURI === S.hosts[k].voice), vg = hv ? hv.gender : V.gender(v), hg = hostGender(k); return v && vg && vg !== hg ? `<p class="hint"><span class="warn">This is a ${vg === 'f' ? "woman's" : "man's"} voice, but ${esc(S.hosts[k].name)} is a ${hg === 'f' ? 'woman' : 'man'}.</span> Pick one from the top group.</p>` : ''; };
    $('#host-settings').innerHTML = ['lady', 'guy'].map(k => { const h = S.hosts[k]; return `<div class="host-card" data-host="${k}">
      <h3><i style="background:var(--${k})"></i>${k === 'lady' ? 'Left seat' : 'Right seat'}</h3>
      <label class="field">Character<select data-k="character">${H.CAST.map(c => `<option value="${c.id}" ${c.id === h.character ? 'selected' : ''}>${esc(c.name)} · ${esc(c.label)}</option>`).join('')}</select></label>
      <label class="field">Name<input type="text" data-k="name" value="${esc(h.name)}"></label>
      <label class="field">Voice<select data-k="voice">${opts(h.voice, hostGender(k))}</select></label>${mismatch(k)}
      <label class="field inline">Rate<input type="range" data-k="rate" min="0.6" max="1.4" step="0.05" value="${h.rate}"><output>${h.rate}</output></label>
      <label class="field inline">Pitch<input type="range" data-k="pitch" min="0.5" max="1.6" step="0.05" value="${h.pitch}"><output>${h.pitch}</output></label>
      <label class="field inline">Volume<input type="range" data-k="volume" min="0" max="1" step="0.05" value="${h.volume}"><output>${h.volume}</output></label>
      <button class="btn small" type="button" data-test="${k}">Test voice</button></div>`; }).join('');
    const african = voices.filter(v => /Asilia|Chilemba|Ezinne|Abeo|Leah|Luke|Imani|Elimu/i.test(v.name));
    const naturals = voices.filter(v => V.quality(v) === 'natural').length;
    const chosenBasic = ['lady', 'guy'].filter(k => !V.isHuman(S.hosts[k].voice) && V.quality(voices.find(v => v.voiceURI === S.hosts[k].voice)) === 'basic');
    const edgeTip = 'For realistic voices, open this file in <b>Microsoft Edge</b>: it adds free Natural voices, including African English ones (Kenya: Asilia, Chilemba; Nigeria: Ezinne, Abeo; South Africa: Leah, Luke).';
    $('#voice-note').innerHTML = !V.supported ? 'This browser has no speech voices. The show runs in captions-only mode.'
      : !voices.length ? 'Voices are still loading. If none appear, the show runs in captions-only mode.'
      : !naturals && voices.some(v => V.quality(v) === 'good') ? `<span class="warn">No natural voices in this browser.</span> The Google voices are the best here, but still less human. ${edgeTip}`
      : !naturals ? `<span class="warn">This browser only offers basic voices, which sound robotic.</span> ${edgeTip}`
      : chosenBasic.length ? `<span class="warn">A basic voice is selected for ${chosenBasic.map(k => esc(S.hosts[k].name)).join(' and ')}.</span> Pick one from "Natural voices" for a more human sound.`
      : african.length ? `Natural voices ready. African English voices found: ${african.map(v => esc(v.name.replace(/^Microsoft\s+/, '').replace(/\s+Online.*$/, ''))).join(', ')}.`
      : `Natural voices ready (${naturals}). ${edgeTip}`;
  }
  $('#host-settings').addEventListener('input', e => {
    const card = e.target.closest('[data-host]'); if (!card) return;
    const k = card.dataset.host, key = e.target.dataset.k; if (!key) return;
    if (key === 'voice' && V.isHuman(e.target.value) && !V.isHuman(S.hosts[k].voice)) S.hosts[k].fallbackVoice = S.hosts[k].voice;
    S.hosts[k][key] = e.target.type === 'range' ? +e.target.value : e.target.value;
    if (key === 'character') { setCharacter(k, e.target.value); return; }
    if (key === 'voice') { saveSettings(); renderHostSettings(); return; }
    if (e.target.type === 'range') e.target.nextElementSibling.textContent = e.target.value;
    if (key === 'name') { $('#name-' + k).textContent = e.target.value; applyShow(); }
    saveSettings();
  });
  $('#host-settings').addEventListener('click', async e => {
    const b = e.target.closest('[data-test]'); if (!b || busy) return;
    busy = true; stopAll = false; const k = b.dataset.test;
    await say(k, `Hello chat, I am ${S.hosts[k].name}. Welcome to ${S.title}.`); clearCaption(); busy = false;
  });
  // Put a different character in a seat: redraw them, and take their default name and voice.
  function setCharacter(seat, id) {
    if (busy) { stop(); }
    const c = castOf(id);
    S.hosts[seat] = { ...S.hosts[seat], character: c.id, name: c.name, voice: V.voices().length ? V.pickDefault(c.id, S.hosts[other(seat)].voice) : '' };
    hosts[seat] = drawHost(seat);
    saveSettings(); applyShow(); renderHostSettings();
    toast(`${c.name} is now in the ${seat === 'lady' ? 'left' : 'right'} seat`);
  }
  $('#speaker-mode').addEventListener('change', e => { S.speaker = e.target.value; saveSettings(); });
  // Illustrated or lifelike hosts: redraw both seats; a host speaking right now keeps talking.
  $('#host-look').addEventListener('click', e => {
    const b = e.target.closest('[data-look]'); if (!b || b.dataset.look === S.look) return;
    S.look = b.dataset.look; saveSettings();
    ['lady', 'guy'].forEach(seat => { const was = hosts[seat].speaking; hosts[seat] = drawHost(seat); if (was) hosts[seat].setSpeaking(true); });
    document.querySelectorAll('#host-look button').forEach(x => x.setAttribute('aria-pressed', x.dataset.look === S.look));
  });
  document.querySelectorAll('#host-look button').forEach(x => x.setAttribute('aria-pressed', x.dataset.look === S.look));
  $('#host-size').addEventListener('click', e => {
    const b = e.target.closest('[data-size]'); if (!b) return;
    S.hostSize = b.dataset.size; saveSettings(); applyShow();
  });
  $('#on-stage').addEventListener('click', e => {
    const b = e.target.closest('[data-stage]'); if (!b) return;
    S.stage = b.dataset.stage; saveSettings(); applyShow();
  });
  V.onVoices(() => {
    let changed = false;
    if (!S.hosts.lady.voice || (!V.isHuman(S.hosts.lady.voice) && !V.voices().some(v => v.voiceURI === S.hosts.lady.voice))) { S.hosts.lady.voice = V.pickDefault(S.hosts.lady.character); changed = true; }
    if (!S.hosts.guy.voice || (!V.isHuman(S.hosts.guy.voice) && !V.voices().some(v => v.voiceURI === S.hosts.guy.voice))) { S.hosts.guy.voice = V.pickDefault(S.hosts.guy.character, S.hosts.lady.voice); changed = true; }
    ['lady', 'guy'].forEach(k => { if (!S.hosts[k].fallbackVoice || !V.voices().some(v => v.voiceURI === S.hosts[k].fallbackVoice)) { S.hosts[k].fallbackVoice = V.isHuman(S.hosts[k].voice) ? V.pickDefault(S.hosts[k].character) : S.hosts[k].voice; changed = true; } });
    if (changed) saveSettings();
    renderHostSettings();
  });

  // ---------- show tab ----------
  function applyShow() {
    $('#show-title').textContent = S.title; $('#show-tagline').textContent = S.tagline; document.title = S.title;
    $('#name-lady').textContent = S.hosts.lady.name; $('#name-guy').textContent = S.hosts.guy.name;
    $('#stage').classList.toggle('no-captions', !S.captions);
    $('#stage').classList.toggle('solo', S.stage !== 'both');
    $('#stage').dataset.solo = S.stage;
    document.querySelectorAll('#on-stage button').forEach(b => b.setAttribute('aria-pressed', b.dataset.stage === S.stage));
    $('#on-stage [data-stage=lady]').textContent = `${S.hosts.lady.name} only`;
    $('#on-stage [data-stage=guy]').textContent = `${S.hosts.guy.name} only`;
    $('#say-who [value=lady]').textContent = S.hosts.lady.name; $('#say-who [value=guy]').textContent = S.hosts.guy.name;
    $('#stage').dataset.size = S.hostSize || 'normal';
    document.querySelectorAll('#host-size button').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === (S.hostSize || 'normal')));
    $('#speaker-mode').disabled = S.stage !== 'both';
    $('#speaker-mode option[value=lady]').textContent = `${S.hosts.lady.name} only (left seat)`;
    $('#speaker-mode option[value=guy]').textContent = `${S.hosts.guy.name} only (right seat)`;
    $('#speaker-note').hidden = S.stage === 'both';
    V.setSilent(S.silent);
    $('#beat-len-out').textContent = S.beatLen + ' s';
  }
  const bindSetting = (id, key, type) => {
    const el = $(id);
    if (type === 'check') el.checked = !!S[key]; else el.value = S[key];
    el.addEventListener(type === 'check' ? 'change' : 'input', () => { S[key] = type === 'check' ? el.checked : type === 'num' ? +el.value : el.value; saveSettings(); applyShow(); if (key === 'title' && !busy) renderIdle(); if (key === 'depth') renderForm(); });
  };
  bindSetting('#set-depth', 'depth');
  bindSetting('#set-title', 'title'); bindSetting('#set-tagline', 'tagline');
  ['hold', 'beats', 'react', 'prompts', 'auto', 'reminder', 'captions', 'silent'].forEach(k => bindSetting('#set-' + k, k, 'check'));
  bindSetting('#set-beat-len', 'beatLen', 'num');
  $('#speaker-mode').value = S.speaker;

  // ---------- tabs, transport, shortcuts ----------
  document.querySelector('.tabs').addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (!t) return;
    document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x === t));
    document.querySelectorAll('.tabpanel').forEach(p => { p.hidden = p.id !== 'tab-' + t.dataset.tab; });
  });
  // Notices are hidden in clean view so they never appear on the captured stage. The first few
  // times, a short hint says how to come back.
  function toggleClean() {
    const on = document.body.classList.toggle('clean');
    document.body.classList.remove('clean-awake'); clearTimeout(wakeT);
    if (on) setTimeout(wake, 50);
    const hint = $('#clean-hint');
    if (on && store.get('cleanHints', 0) < 3) {
      store.set('cleanHints', store.get('cleanHints', 0) + 1);
      hint.hidden = false; hint.style.animation = 'none'; void hint.offsetWidth; hint.style.animation = '';
      clearTimeout(hint._t); hint._t = setTimeout(() => { hint.hidden = true; }, 3300);
    } else hint.hidden = true;
  }
  const isClean = () => document.body.classList.contains('clean');
  let wakeT = 0;
  function wake() {
    if (!isClean()) return;
    document.body.classList.add('clean-awake');
    clearTimeout(wakeT); wakeT = setTimeout(() => document.body.classList.remove('clean-awake'), 3000);
  }
  ['mousemove', 'mousedown', 'touchstart', 'wheel'].forEach(ev => document.addEventListener(ev, wake, { passive: true }));
  $('#clean-exit').addEventListener('click', () => { if (isClean()) toggleClean(); });
  $('#stage').addEventListener('dblclick', () => { if (document.body.classList.contains('clean')) toggleClean(); });
  const ACT = { next: readNext, pause: togglePause, skip, stop, hold: () => oneLiner('hold', { name: currentName() }), call: () => oneLiner('next'), open: () => oneLiner('open'), close: () => oneLiner('close'), clean: toggleClean, popout: () => (stageWin && !stageWin.closed ? stageWin.focus() : openStageWindow()) };
  const currentName = () => (queue.find(q => q.status === 'reading') || queue.find(q => q.status === 'waiting') || { label: 'our next guest' }).label.split(' · ')[0];
  $('#transport').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](); });
  $('#talk').addEventListener('click', e => { const b = e.target.closest('[data-talk]'); if (b) interrupt({ key: b.dataset.talk }); });
  $('#say-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = $('#say-text').value.trim(); if (!text) { $('#say-text').focus(); return; }
    interrupt({ key: 'say', text, host: $('#say-who').value });
    $('#say-text').value = '';
  });
  function onKey(e) {
    if (e.target.closest && e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'j' || k === 'b') { e.preventDefault(); interrupt({ key: k === 'j' ? 'join' : 'brb' }); return; }
    const map = { n: 'next', p: 'pause', s: 'skip', escape: 'stop', w: 'hold', c: 'call', h: 'clean' };
    if (k === 'escape' && isClean()) { e.preventDefault(); toggleClean(); return; }
    if (map[k]) { e.preventDefault(); ACT[map[k]](); }
  }
  document.addEventListener('keydown', onKey);
  $('#copy-script').addEventListener('click', () => {
    const text = $('#script').innerText;
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Script copied'), () => toast('Select the text to copy it'));
  });
  window.addEventListener('beforeunload', () => { V.cancel(); if (stageWin && !stageWin.closed) stageWin.close(); });

  // ---------- version ----------
  // Shown in the Show tab, so the owner can tell whether the file on the computer is the newest one.
  const VERSION = '29 December 2026';
  const WHATS_NEW = [
    'Human voices (Kokoro): natural-sounding voices that run offline after one download, including Emma, the British voice from your sample. Hosts tab, Human voices.',
    'The offline AI warms up as soon as it starts, so the first answer is not the slow one, and the AI panel tells you how long answers take and when the Small model would be better.',
    'This version line, so you always know which file you have.',
    'Earlier this month: offline AI answers, the question engine, the Stage window, Host talk, interruptions that resume, Large hosts and the Lifelike look.'
  ];
  $('#version').innerHTML = `<b>Version: ${VERSION}</b><details><summary>What's new</summary><ul>${WHATS_NEW.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`;

  // ---------- human voices panel (Hosts tab) ----------
  const HV = window.KIHuman;
  if (HV) {
    if (S.humanFast === undefined) S.humanFast = false;
    $('#human-fast').checked = !!S.humanFast;
    let hvDownloaded = false;
    const usesHuman = () => ['lady', 'guy'].some(k => V.isHuman(S.hosts[k].voice));
    const sizeOf = f => f ? 'about 330 MB' : 'about 90 MB';
    function paintHuman(st) {
      const el = $('#human-status');
      el.innerHTML = !HV.supported() ? '<span class="warn">This browser cannot play human voices.</span> The normal voices keep working.'
        : st.state === 'loading' ? `Loading human voices: ${st.detail || ''}${st.progress ? ' ' + st.progress + '%' : ''}. ${hvDownloaded ? 'Reading them from this computer.' : `The first time this downloads ${sizeOf(S.humanFast)}; keep this page open and online until it finishes.`}`
        : st.state === 'ready' ? `<b>Ready</b>: human voices are running offline on this computer.${usesHuman() ? '' : ' Press "Give both hosts a human voice", or pick one in each host\'s Voice menu below.'}`
        : st.state === 'error' ? (/fetch|network|download/i.test(st.error) ? '<span class="warn">The voices could not be downloaded.</span> Check the internet connection (only needed the first time) and press the button again.' : `<span class="warn">Human voices could not start</span> (${esc(st.error).slice(0, 120)}). The normal voices keep working.${S.humanFast ? ' Try again without "Faster speech".' : ''}`)
        : hvDownloaded ? 'Human voices are downloaded. Press Switch on: they start offline.' : `Not downloaded yet. Press Download (${sizeOf(S.humanFast)}, internet needed once).`;
      $('#human-load').textContent = st.state === 'ready' ? 'Running' : hvDownloaded ? 'Switch on' : 'Download and switch on';
      $('#human-load').disabled = !HV.supported() || st.state === 'loading' || st.state === 'ready';
      $('#human-assign').disabled = st.state !== 'ready';
      $('#human-delete').disabled = !hvDownloaded || st.state === 'loading';
    }
    const refreshHuman = async () => { hvDownloaded = await HV.isDownloaded(S.humanFast); paintHuman(HV.status()); };
    HV.onStatus(st => { paintHuman(st); if (st.state === 'ready' || st.state === 'error') { if (st.state === 'ready') hvDownloaded = true; renderHostSettings(); } });
    $('#human-fast').addEventListener('change', e => { S.humanFast = e.target.checked; saveSettings(); refreshHuman(); });
    $('#human-load').addEventListener('click', async () => {
      try { await HV.load(S.humanFast); toast('Human voices are ready'); ['lady', 'guy'].forEach(k => { if (V.isHuman(S.hosts[k].voice)) HV.prepare(S.hosts[k].voice.slice(6)); }); }
      catch (err) { toast('Human voices could not start. The normal voices keep working.'); }
    });
    $('#human-assign').addEventListener('click', () => {
      ['lady', 'guy'].forEach(k => {
        const id = HV.SUGGEST[S.hosts[k].character] || HV.SUGGEST[k];
        if (!V.isHuman(S.hosts[k].voice)) S.hosts[k].fallbackVoice = S.hosts[k].voice;
        S.hosts[k].voice = 'human:' + (S.hosts.lady.voice === 'human:' + id && k === 'guy' ? 'bm_george' : id);
        HV.prepare(S.hosts[k].voice.slice(6));
      });
      saveSettings(); renderHostSettings(); toast('Both hosts now have a human voice. Press Test voice to hear them.');
    });
    $('#human-delete').addEventListener('click', async () => {
      if (!confirm('Delete the downloaded human voices from this computer? You can download them again later.')) return;
      await HV.remove(); refreshHuman(); renderHostSettings(); toast('Human voices deleted. The hosts use their normal voices.');
    });
    // A host uses a human voice and they are downloaded: start them again quietly (offline).
    refreshHuman().then(() => { if (usesHuman() && hvDownloaded) HV.load(S.humanFast).catch(() => {}); });
  }

  // ---------- AI controls (Show tab) ----------
  if (AI) {
    const sel = $('#ai-model');
    sel.innerHTML = Object.entries(AI.MODELS).map(([k, m]) => `<option value="${k}">${m.name}: ${m.size}, ${m.note}</option>`).join('');
    sel.value = S.ai.model;
    $('#ai-use').checked = !!S.ai.use;
    let downloaded = false;
    const refreshDownloaded = async () => { downloaded = await AI.isDownloaded(S.ai.model); paintAI(AI.status()); };
    function paintAI(st) {
      const m = AI.MODELS[S.ai.model], el = $('#ai-status');
      const msg = !st.supported ? '<span class="warn">This browser cannot run the AI.</span> It needs WebGPU: a recent Microsoft Edge or Chrome on a computer with a graphics card. Questions are answered by the built-in engine, which works everywhere.'
        : st.state === 'loading' ? `Loading the ${m.name} model: ${st.progress}%. ${downloaded ? 'Reading it from this computer.' : `The first time this downloads ${m.size}; keep this page open and online until it finishes.`}`
        : st.state === 'ready' ? `<b>Ready</b>: the ${AI.MODELS[st.model].name} model is running offline on this computer.${S.ai.use ? ' It is writing the answers to questions.' : ' Tick the box below to let it write answers.'}${st.avgSecs != null ? ` Answers take about ${st.avgSecs} seconds here.` : ''}${st.avgSecs > 35 && st.model !== 'small' ? ' <span class="warn">That is slow for live use: choose Small above and press Switch on for faster answers.</span>' : ''}`
        : st.state === 'error' ? (/fetch|network|store https/i.test(st.error)
          ? '<span class="warn">The model could not be downloaded.</span> Check the internet connection (it is only needed for the first download) and press the button again. The built-in engine answers questions meanwhile.'
          : /memory|device|adapter|gpu|webgpu/i.test(st.error)
          ? '<span class="warn">This computer\'s graphics card could not run that model.</span> Try the Small model, or close other heavy programs. The built-in engine answers questions meanwhile.'
          : `<span class="warn">The AI could not start</span> (${esc(st.error).slice(0, 120)}). The built-in engine answers questions meanwhile. Try the Small model.`)
        : downloaded ? `The ${m.name} model is downloaded. Press Switch on: it starts offline.` : `Not downloaded yet. Choose a model and press Download (${m.size}, internet needed once).`;
      el.innerHTML = msg;
      $('#ai-load').textContent = st.state === 'ready' && st.model === S.ai.model ? 'Running' : downloaded ? 'Switch on' : 'Download and switch on';
      $('#ai-load').disabled = !st.supported || st.state === 'loading' || (st.state === 'ready' && st.model === S.ai.model);
      $('#ai-off').disabled = st.state !== 'ready';
      $('#ai-try').disabled = st.state !== 'ready';
      $('#ai-delete').disabled = !st.supported || !downloaded || st.state === 'loading';
    }
    AI.onStatus(st => { paintAI(st); if (st.state === 'ready') { downloaded = true; prefetchAI(); } });
    sel.addEventListener('change', () => { S.ai.model = sel.value; saveSettings(); refreshDownloaded(); });
    $('#ai-use').addEventListener('change', e => { S.ai.use = e.target.checked; saveSettings(); paintAI(AI.status()); prefetchAI(); });
    $('#ai-load').addEventListener('click', async () => {
      try { await AI.load(S.ai.model); if (!S.ai.use) { S.ai.use = true; $('#ai-use').checked = true; saveSettings(); } toast('The offline AI is ready'); }
      catch (err) { toast('The AI could not start. The built-in engine keeps answering questions.'); }
    });
    $('#ai-off').addEventListener('click', async () => { await AI.unload(); toast('AI switched off. The built-in engine answers questions.'); });
    $('#ai-delete').addEventListener('click', async () => {
      if (!confirm('Delete the downloaded AI model from this computer? You can download it again later.')) return;
      try { await AI.remove(S.ai.model); toast('Model deleted'); } catch (e) { toast('Could not delete the model'); }
      refreshDownloaded();
    });
    $('#ai-try').addEventListener('click', async () => {
      const line = $('#ai-q').value.trim(); if (!line) { $('#ai-q').focus(); return; }
      const parsed = R.parseLine(line.includes(',') || line.startsWith('?') ? line : '? ' + line);
      const entry = parsed && (parsed.type === 'question' || (parsed.person && parsed.person.question)) ? parsed : { type: 'question', question: line.replace(/^\?\s*/, '') };
      const out = $('#ai-out'); out.hidden = false; out.textContent = 'Writing…';
      const t0 = performance.now(), res = await AI.answerFor(entry, { host: S.hosts.lady.name });
      const secs = ((performance.now() - t0) / 1000).toFixed(1);
      out.innerHTML = res ? `<b>AI answer</b> <small>(${secs} s)</small><p>${esc(res.text)}</p>` : `<b>The built-in engine would answer this one</b> <small>(${secs} s)</small><p>Either it is a safety, health, legal or money question, or the AI's answer did not pass the checks.</p>`;
    });
    // Switched on last time and already downloaded: start it again quietly (offline).
    refreshDownloaded().then(() => { if (S.ai.use && downloaded && AI.supported()) AI.load(S.ai.model).catch(() => {}); });
  }

  // ---------- stage window ----------
  // The stage moves into its own window with nothing else in it, for capture in OBS or another
  // streaming app; every control stays here. It is the same live stage, moved, not a copy, so
  // voices, lip sync and captions stay in sync. Closing that window brings the stage back.
  function openStageWindow() {
    if (stageWin && !stageWin.closed) { stageWin.focus(); return; }
    if (isClean()) toggleClean();
    const w = window.open('', 'reading-room-stage', 'width=1280,height=720');
    if (!w) { toast('The browser blocked the stage window. Allow pop-ups for this page, then try again.'); return; }
    const d = w.document;
    d.open(); d.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(S.title)} · Stage</title></head><body class="stage-window"></body></html>`); d.close();
    document.querySelectorAll('style, link[rel=stylesheet]').forEach(st => d.head.appendChild(d.importNode(st, true)));
    const stage = document.querySelector('#stage');
    const holder = document.createElement('div');
    holder.className = 'stage-holder'; holder.id = 'stage-holder';
    holder.innerHTML = `<div><b>The stage is in its own window</b><p>Capture the window called <em>${esc(S.title)} · Stage</em> in your streaming app. Viewers see only the stage; every control stays here.</p><p class="hint">In the stage window, press F11 for full screen. Keyboard shortcuts work in both windows.</p><div class="form-actions"><button class="btn" type="button" id="stage-focus">Show stage window</button><button class="btn primary" type="button" id="stage-back">Bring the stage back here</button></div></div>`;
    stage.replaceWith(holder);
    d.body.appendChild(d.adoptNode(stage));
    stageWin = w;
    H.setClock(w);
    d.addEventListener('keydown', onKey);
    holder.querySelector('#stage-back').addEventListener('click', closeStageWindow);
    holder.querySelector('#stage-focus').addEventListener('click', () => stageWin && stageWin.focus());
    w.addEventListener('pagehide', () => returnStage(w));
    document.body.classList.add('stage-out');
    $('[data-act=popout]').textContent = 'Stage window: open';
    toast('Stage window opened. Capture it in your streaming app.');
  }
  function returnStage(w) {
    const holder = document.querySelector('#stage-holder');
    const stage = w.document.querySelector('#stage');
    if (holder && stage) holder.replaceWith(document.adoptNode(stage));
    stageWin = null; H.setClock(window);
    document.body.classList.remove('stage-out');
    const b = document.querySelector('[data-act=popout]'); if (b) b.textContent = 'Stage window';
  }
  function closeStageWindow() { if (stageWin && !stageWin.closed) { const w = stageWin; returnStage(w); w.close(); } }
  // If the stage window is closed in a way that skips its page-hide event, still bring the stage back.
  setInterval(() => { if (stageWin && stageWin.closed) returnStage(stageWin); }, 1000);

  // ---------- start ----------
  queue.forEach(q => { if (q.status === 'reading') q.status = 'waiting'; });
  applyShow(); renderForm(); renderQueue(); renderIdle(); renderHostSettings();
  window.KIShow = { addEntry, readNext, stop, skip, togglePause, get busy() { return busy; }, get queue() { return queue; }, settings: S };
})();
