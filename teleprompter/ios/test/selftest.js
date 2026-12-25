// Runs inside the iPhone app on a simulator, with WebKit's pretend camera.
(async () => {
  const say = (line) => webkit.messageHandlers.test.postMessage({ line });
  const check = (name, ok, extra = '') => say(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`);
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const until = async (what, test, ms = 20000) => {
    const end = performance.now() + ms;
    while (performance.now() < end) { if (test()) return true; await wait(50); }
    throw new Error('gave up waiting for ' + what);
  };
  window.addEventListener('error', (e) => say('FAIL page error ' + e.message));
  window.confirm = () => true;
  // Which browser call keeps the page waiting? The slowest ones, by name.
  const slow = [];
  const time = (owner, names) => names.forEach((name) => {
    const real = owner && owner[name];
    if (typeof real !== 'function') return;
    owner[name] = function (...a) {
      const t = performance.now();
      try { return real.apply(this, a); } finally { const took = performance.now() - t; if (took > 150) slow.push(`${name} ${Math.round(took)} ms`); }
    };
  });
  time(MediaStreamTrack.prototype, ['getCapabilities', 'getSettings', 'stop', 'clone']);
  time(HTMLMediaElement.prototype, ['play', 'pause', 'load']);
  time(WebGLRenderingContext.prototype, ['texImage2D', 'readPixels', 'finish', 'getError', 'compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter']);
  time(CanvasRenderingContext2D.prototype, ['drawImage', 'getImageData']);
  time(HTMLCanvasElement.prototype, ['captureStream', 'getContext']);
  time(MediaRecorder.prototype, ['start', 'stop', 'requestData']);
  // Longest time the page did not answer while `ms` passed.
  const longestFreeze = async (ms) => {
    let worst = 0, last = performance.now(); const end = last + ms;
    while (last < end) { await wait(5); const now = performance.now(); worst = Math.max(worst, now - last); last = now; }
    return Math.round(worst);
  };
  const colour = (source, w, h) => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'); x.drawImage(source, 0, 0, w, h, 0, 0, 32, 32);
    const d = x.getImageData(0, 0, 32, 32).data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    return Math.round(sum / 3072);
  };
  try {
    say('browser ' + navigator.userAgent);
    let draws = 0;
    const draw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...a) { draws++; return draw.apply(this, a); };
    await wait(1500);
    // With one camera the app films too. The other parts test the way of the page,
    // which is still used when the app's camera does not open.
    const inApp = ['buttons', 'slides'].includes(window.TESTPART);
    if (!inApp) TeleprompterNative.soloCamera = false;
    const ready = (what = 'camera') => until(what, () => !$('cam-record').disabled && (inApp || cam.videoWidth > 0), 60000);
    // The app's own recorder, with pretend cameras: blue = front (F), red = back (b).
    // After each take the app prints what is really in the finished file.
    const events = []; const pass = window.teleprompterDual;
    let last = {};
    window.teleprompterDual = (what, d) => { events.push(what); if (what === 'finished') last = d; if (what === 'failed' || what === 'recordFailed') say('FAIL ' + what + ' ' + d.why); pass(what, d); };
    const film = async (name, ms, middle, size = /1080 × 1920|1920 × 1080/) => {
      const state = () => `button ${$('cam-record').className} ${$('cam-record').disabled ? 'locked' : 'free'}, ${$('cam-timer').textContent}, review ${$('cam-review').classList.contains('show')}, message ${$('camera-error').classList.contains('show') ? $('camera-error').textContent : '-'}, app said ${events.slice(-6).join()}`;
      await until('the record button', () => !$('cam-record').disabled, 30000).catch(e => { say(state()); throw e; });
      const pressed = performance.now();
      $('cam-record').click();
      // A slow Mac needs long for each new kind of picture; then the times below show it.
      await until('recording', () => $('cam-record').classList.contains('rec') && /^\d/.test($('cam-timer').textContent), 90000).catch(e => { say(state()); throw e; });
      if (performance.now() - pressed > 3000) say(`recording began ${Math.round(performance.now() - pressed)} ms after the press; ${state()}`);
      const freeze = longestFreeze(ms);
      await wait(ms / 2); if (middle) middle(); await wait(ms / 2);
      const stop = performance.now(); $('cam-record').click();
      await until('the finished video', () => $('cam-review').classList.contains('show'), 30000);
      const text = $('cam-size').textContent;
      check(name, last.seconds > ms / 1000 - 1.5 && !last.note && size.test(text) && /Sound: /.test(text) && $('cam-still').querySelector('img').src.length > 2000,
        `${last.seconds} s ${last.note} ${text} Longest pause ${await freeze} ms, stop ${Math.round(performance.now() - stop)} ms`);
      await wait(2500); // the app reads the file back
      $('cam-retake').click(); await wait(500);
    };
    // The steady test tone as the chosen microphone.
    const dual = TeleprompterNative.dual; let tone = '';
    TeleprompterNative.dual = (what, d = {}) => dual(what, tone && 'mic' in d ? { ...d, mic: tone } : d);
    $('start-camera-btn').click();
    const cam = $('camera-bg');
    await ready();
    $('voice-clean').click(); // the test tone should stay as it is
    if (inApp) say(`the app films: ${$('prompter-view').classList.contains('duo-app')}, the page has a camera: ${!!cam.srcObject}, microphone: ${$('mic-status').textContent}`);
    await wait(1000);
    const st = cam.srcObject?.getVideoTracks()[0].getSettings() || {};
    say(`camera picture ${cam.videoWidth}x${cam.videoHeight}, track ${st.width}x${st.height}, frame callback ${!!cam.requestVideoFrameCallback}`);

    // Two Macs can share the work: one tests the picture, one the microphones.
    if (window.TESTPART === 'interview') {
      say('app can film with two cameras: ' + TeleprompterNative.dualCamera);
      const up = () => until('both cameras', () => !$('cam-record').disabled && $('cam-duo').classList.contains('on'), 60000);
      $('cam-duo').click(); await up();
      check('both cameras open', events.includes('ready'), events.join());
      say('microphone: ' + $('mic-status').textContent);
      $('duo-me').click(); $('cam-duo').click(); await wait(1500);
      say('ready for a picture'); await wait(5000);
      tone = 'Test tone';
      $('cam-panel').classList.add('show');
      [...$('mic-choices').children].pop()?.click();
      await wait(1500); await up(); say('microphone: ' + $('mic-status').textContent);
      $('cam-panel').classList.remove('show');
      say('EXPECT guest big, me in the corner, swapped in the middle');
      await film('take 1', 5000, () => $('cam-flip').click());
      $('cam-flip').click(); await wait(300);
      $('duo-split').click(); await wait(500);
      say('EXPECT split, me on top');
      await film('take 2', 4000);
      [...document.querySelectorAll('#look-chips button')].find(c => c.textContent === 'Golden').click(); await wait(500);
      say('EXPECT split with Golden, warmer and brighter');
      await film('take 3', 4000);
      check('the switches for the sound are there', !$('voice-row').hidden && $('voice-even').checked && $('voice-full').checked && !$('voice-clean').checked);
      tone = 'Test hiss'; dual('mic', { mic: tone }); await wait(2000);
      say('EXPECT sound everywhere: a loud hiss');
      await film('hiss as it comes', 3000);
      $('voice-clean').click(); await wait(2000);
      say('EXPECT sound 0: the hiss is cleared away');
      await film('hiss, noise cleared', 3000);
      $('voice-clean').click(); await wait(500);
      // The microphone falls silent without a word, as after some calls: the app has to
      // notice, open it again, and Stop has to work all the time.
      tone = 'Test drop'; dual('mic', { mic: tone }); await wait(300);
      say('EXPECT one gap of a few seconds in the sound, and sound again after it');
      let locked = 0; const guard = setInterval(() => { if ($('cam-record').classList.contains('rec') && $('cam-record').disabled && $('cam-timer').textContent !== 'Stopping…') locked++; }, 100);
      await film('take 4, silent microphone', 15000);
      clearInterval(guard);
      check('Stop could be pressed all the time', !locked, locked);
      tone = 'Test tone'; dual('mic', { mic: tone }); await wait(500);
      // The cameras stand still for a moment.
      dual('hold'); await until('the message', () => /stands still/.test($('camera-error').textContent) && $('camera-error').classList.contains('show'), 15000);
      dual('go'); await until('the message to go', () => !$('camera-error').classList.contains('show'), 15000);
      check('a picture that stands still is noticed', events.includes('still') && events.includes('moving'));
      // A longer take, left behind as if the app had been closed before it was saved.
      $('cam-record').click(); await until('recording', () => $('cam-record').classList.contains('rec') && /^\d/.test($('cam-timer').textContent), 30000); await wait(15000);
      $('cam-record').click(); await until('the finished video', () => $('cam-review').classList.contains('show'), 30000); await wait(2500);
      dual('leave');
      check('long take is whole', last.seconds > 13 && !last.note, `${last.seconds} s ${last.note}`);
      $('cam-retake').click(); await wait(500);
      // Watching: the app opens its own player and gives the microphone back afterwards.
      $('cam-record').click(); await until('recording', () => $('cam-record').classList.contains('rec') && /^\d/.test($('cam-timer').textContent), 30000); await wait(2500);
      $('cam-record').click(); await until('the finished video', () => $('cam-review').classList.contains('show'), 30000);
      $('cam-watch').click(); await wait(6000);
      say('player: ' + (events.includes('watched') ? 'closed by itself' : 'open'));
      dual('unwatch'); await until('watched', () => events.includes('watched'), 30000); await up();
      check('after watching the microphone is back', /is on/.test($('mic-status').textContent), $('mic-status').textContent);
      $('cam-retake').click(); await wait(500);
      // Off and on again: the cameras must change hands each time.
      for (let i = 0; i < 4; i++) {
        $('duo-off').click();
        await until('one camera again', () => cam.srcObject && cam.videoWidth > 0 && !$('cam-record').disabled, 60000);
        const at = cam.currentTime; await wait(700);
        if (cam.currentTime <= at) say('FAIL the single camera stands still');
        $('cam-duo').click(); await up();
      }
      check('off and on again 4 times', true);
      $('cam-close').click(); await wait(800);
      check('closing goes back to the script', $('editor-view').classList.contains('active'));
      dual('offer'); await wait(2500); dual('unwatch'); await wait(1500);
      $('start-camera-btn').click(); await until('camera', () => cam.videoWidth > 0 && !$('cam-record').disabled, 60000);
      check('and the usual camera works', !$('cam-duo').classList.contains('on'));
    }
    if (window.TESTPART === 'slides') {
      // Pictures instead of a guest. They are red (b), I am blue (F); the second one has the colours the other way round.
      // The first one has a blue edge above and on the left: neither upside down nor mirrored.
      const drawn = (w, h, colour, edge) => new Promise(done => {
        const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = c.getContext('2d');
        pen.fillStyle = colour; pen.fillRect(0, 0, w, h);
        if (edge) { pen.fillStyle = edge; pen.fillRect(0, 0, w, h / 3); pen.fillRect(0, 0, w / 4, h); }
        c.toBlob(b => done(new File([b], colour.slice(1) + '.png', { type: 'image/png' })), 'image/png');
      });
      const files = new DataTransfer();
      files.items.add(await drawn(1600, 1424, '#c8281e', '#1e28dc')); files.items.add(await drawn(1600, 1424, '#1e28dc', '#c8281e'));
      tone = 'Test tone';
      $('pic-file').files = files.files;
      $('pic-file').dispatchEvent(new Event('change'));
      await until('the pictures', () => $('pic-count').textContent === '1 / 2' && $('cam-pic').classList.contains('on'));
      await ready('camera with a picture'); await wait(1500);
      check('the app films it', $('prompter-view').classList.contains('duo-app') && !cam.srcObject, $('mic-status').textContent);
      say('ready for a picture'); await wait(5000);
      const lay = TeleprompterNative.dual;
      TeleprompterNative.dual = (what, d = {}) => { if (what === 'slide') say(`slide sent, ${d.data.length} letters, shows ${$('pic-count').textContent}`); return lay(what, d); };
      say('EXPECT picture (b) on top with F above and on the left, me (F) below; at the end b above and on the left, F in it');
      await film('take 1, next picture in the middle', 10000, () => $('pic-next').click());
      $('pic-back').click(); document.querySelector('[data-pic=under]').click(); await wait(800);
      say('EXPECT me (F) on top, picture (b) below');
      await film('take 2', 4000);
      document.querySelector('[data-pic=me]').click(); [...document.querySelectorAll('#look-chips button')].find(c => c.textContent === 'Golden').click(); await wait(800);
      say('EXPECT picture whole, me in the corner with Golden; the picture keeps about 200 40 30');
      await film('take 3', 4000);
      document.querySelector('[data-pic=pic]').click(); await wait(800);
      say('EXPECT me whole with Golden, picture in the corner');
      await film('take 4', 4000);
      document.querySelector('[data-pic=top]').click();
      for (let i = 0; i < 20; i++) { $(i % 2 ? 'pic-back' : 'pic-next').click(); await wait(60); }
      await wait(1000); const freeze = longestFreeze(3000); $('cam-flip').click(); await wait(1000); await ready(); $('cam-flip').click(); await ready();
      check('changed 20 times quickly, flipped twice', $('pic-count').textContent === '1 / 2', `longest pause ${await freeze} ms`);
      say('EXPECT with Golden: as take 1, first and second picture, both there');
      await film('take 5, 20 seconds', 20000, () => $('pic-next').click());
      for (let i = 0; i < 3; i++) { $('pic-off').click(); await wait(400); await ready(); $('cam-pic').click(); await wait(400); await ready(); }
      if (TeleprompterNative.dualCamera) { $('cam-duo').click(); await wait(400); await ready('interview'); $('cam-pic').click(); await wait(400); await ready(); }
      check('off and on, and between the modes', $('cam-pic').classList.contains('on') && !$('pic-nav').hidden);
      await film('take 6 afterwards', 4000);
      // The same in 4K: twice as large, everything in its place.
      $('q-4k').click(); await wait(400); await ready('Picture in 4K'); await wait(1500);
      say($('quality-note').textContent);
      say('EXPECT in 4K: as take 1, with Golden');
      await film('take 4K with a picture', 6000, () => $('pic-next').click(), /2160 × 3840/);
      $('q-hd').click(); await wait(400); await ready('Picture in Full HD again');
      $('pic-off').click(); await wait(400); await ready();
      say('EXPECT one camera: all F');
      await film('take 7, one camera again', 4000);
      $('cam-close').click(); await wait(800);
      check('closing goes back to the script', $('editor-view').classList.contains('active'));
    }
    if (window.TESTPART === 'buttons') {
      say('ready signal for looks: ' + !!document.createElement('canvas').getContext('webgl').getExtension('KHR_parallel_shader_compile'));
      $('cam-settings').click(); await wait(800);
      const layout = (() => {
        const p = document.getElementById('cam-panel'), r = p.getBoundingClientRect(), v = { videoWidth: 1080, videoHeight: 1920 }, b = document.getElementById('prompter-view').getBoundingClientRect();
        const k = Math.max(b.width / v.videoWidth, b.height / v.videoHeight), m = document.querySelector('#cam-grid path').getScreenCTM();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), screen: innerHeight, room: p.scrollHeight - p.clientHeight, at: Math.round(p.scrollTop),
          off: Math.max(Math.abs(m.a * v.videoWidth / 3 + m.e - (b.left + b.width / 2 - v.videoWidth * k / 6)), Math.abs(m.d * v.videoHeight / 3 + m.f - (b.top + b.height / 2 - v.videoHeight * k / 6))),
          grid: getComputedStyle(document.getElementById('cam-grid')).display };
      });
      const first = layout();
      check('settings fit on the screen', first.top >= 0 && first.bottom <= first.screen, JSON.stringify(first));
      check('grid on the thirds of the picture', first.grid === 'block' && first.off < 2);
      $('cam-panel').scrollTop = 9999; await wait(300);
      const last = layout();
      check('settings scroll to the end', last.room > 0 && last.at >= last.room - 2, JSON.stringify(last));
      say('ready for a picture'); await wait(5000);
      $('cam-settings').click(); await wait(300);
      // Presses everything again and again.
      const looks = [...document.querySelectorAll('#look-chips button')];
      const gold = looks.find(c => c.textContent === 'Golden');
      let worst = 0;
      for (let round = 1; round <= 14; round++) {
        const list = [gold, looks[0], gold, $('cam-light-toggle'), $('cam-settings'), $('cam-look'), $('cam-look'), $('cam-scroll'), $('cam-restart'), $('cam-close')];
        for (const el of list) {
          const t = performance.now(); el.click(); const own = performance.now() - t;
          await wait(80);
          const took = performance.now() - t - 80; worst = Math.max(worst, took);
          if (took > 400) say(`round ${round}: ${el.id || el.textContent} held the page ${Math.round(took)} ms, its own click ${Math.round(own)} ms; ${slow.splice(0).join(', ') || 'no slow call'}`);
        }
        const t = performance.now(); $('start-camera-btn').click();
        await ready('camera again');
        const took = performance.now() - t;
        if (took > 3000) say(`round ${round}: the camera needed ${Math.round(took)} ms`);
        await wait(400);
      }
      check('no freeze in 14 rounds', worst < 400, `slowest ${Math.round(worst)} ms`);
      // Filming with one camera, in the app.
      say('microphones to choose: ' + [...$('mic-choices').children].map(b => b.textContent + (b.classList.contains('on') ? ' (on)' : '')).join(', '));
      tone = 'Test tone'; $('cam-panel').classList.add('show'); $('mic-choices').lastElementChild?.click(); await wait(1000); await ready('microphone'); $('cam-panel').classList.remove('show');
      say('microphone: ' + $('mic-status').textContent);
      looks[0].click(); await wait(300);
      say('EXPECT front camera only'); await film('one camera, take 1', 5000);
      gold.click(); await wait(300);
      say('EXPECT front camera only, warmer and brighter'); await film('one camera, take 2 with Golden', 4000);
      // From one camera to the other, again and again.
      let turn = 0;
      for (let i = 0; i < 7; i++) { const t = performance.now(); $('cam-flip').click(); await wait(50); await ready('the other camera'); turn = Math.max(turn, performance.now() - t); await wait(200); }
      check('flip 7 times', turn < 4000, `slowest ${Math.round(turn)} ms`);
      looks[0].click();
      say('EXPECT back camera only, half a minute without a gap'); await film('one camera, a longer take', 30000, () => { $('cam-scroll').click(); setTimeout(() => $('cam-scroll').click(), 1000); });
      $('q-4k').click(); await wait(50); await ready('4K'); say($('quality-note').textContent);
      say('EXPECT back camera only, 4K (a pretend iPhone is slow at this)'); await film('one camera, 4K', 5000, null, /2160 × 3840/);
      $('q-hd').click(); await wait(50); await ready('Full HD');
      // Into interview mode and out again.
      for (let i = 0; i < 4; i++) {
        $('cam-duo').click(); await until('both cameras', () => !$('cam-record').disabled && $('cam-duo').classList.contains('on'), 60000);
        if (i === 3) { say('EXPECT guest big, me in the corner'); $('cam-duo').click(); await film('an interview in between', 4000); }
        $('duo-off').click(); await wait(50); await ready('one camera again');
      }
      check('interview on and off 4 times', !$('cam-duo').classList.contains('on') && !cam.srcObject);
      dual('hold'); await until('the message', () => /stands still/.test($('camera-error').textContent) && $('camera-error').classList.contains('show'), 15000);
      dual('go'); await until('the message to go', () => !$('camera-error').classList.contains('show'), 15000);
      check('a picture that stands still is noticed', true);
      check('the page never had to film', !cam.srcObject && !events.includes('failed'), $('freeze-notes').textContent);
    }
    if (!['microphone', 'buttons', 'interview', 'slides'].includes(window.TESTPART)) {
    $('cam-look').click();
    const chips = [...document.querySelectorAll('#look-chips button')];
    for (const chip of chips) {
      chip.click();
      const from = draws;
      const freeze = await longestFreeze(2000);
      const canvas = $('cam-canvas');
      const on = canvas.classList.contains('on');
      check(`look ${chip.textContent}`, freeze < 400 && chip.classList.contains('on'),
        `longest pause ${freeze} ms, ${(draws - from) / 2} pictures/s, canvas ${on ? canvas.width + 'x' + canvas.height : 'off'}`);
    }
    // Is it the app or the machine? The screen alone, then with the plain camera.
    for (const [name, chip] of [['Original', chips[0]], ['Golden', chips.find(c => c.textContent === 'Golden')]]) {
      chip.click();
      let ticks = 0, go = true;
      const f = () => { ticks++; if (go) requestAnimationFrame(f); };
      requestAnimationFrame(f);
      await wait(3000);
      go = false;
      say(`screen refreshes with ${name}: ${(ticks / 3).toFixed(1)}/s`);
    }
    let slowest = 0, slowestName = ''; slow.length = 0;
    const golden = chips.find(c => c.textContent === 'Golden');
    for (let round = 0; round < 3; round++) {
      for (const el of [golden, chips[0], golden, $('cam-light-toggle'), $('cam-settings'), $('cam-look'), $('cam-look'),
        $('cam-scroll'), $('cam-restart'), $('cam-close')]) {
        const t = performance.now(); el.click(); await wait(80); const took = performance.now() - t - 80; if (took > slowest) { slowest = took; slowestName = el.id || el.textContent; }
      }
      $('start-camera-btn').click();
      await until('camera again', () => !$('cam-record').disabled && cam.videoWidth > 0);
      await wait(400);
    }
    check('every button, back and forth', slowest < 400, `slowest ${Math.round(slowest)} ms, ${slowestName}; slow calls: ${slow.join(', ') || 'none'}`);

    // Which kinds of recording work here at all?
    chips.find(c => c.textContent === 'Golden').click();
    await wait(1500);
    say(`audio track ${cam.srcObject.getAudioTracks()[0]?.readyState}, muted ${cam.srcObject.getAudioTracks()[0]?.muted}; video muted ${cam.srcObject.getVideoTracks()[0].muted}`);
    const painted = () => $('cam-canvas').captureStream(30).getVideoTracks()[0];
    const all = () => cam.srcObject.getTracks();
    // Can the file be played? iPhones load nothing until play is pressed, so press it.
    const playable = async (blob) => {
      const v = document.createElement('video');
      v.muted = v.playsInline = true;
      v.style.cssText = 'position:fixed;left:0;top:0;width:80px;height:80px;z-index:99';
      document.body.append(v);
      v.src = URL.createObjectURL(blob);
      let out = '';
      try {
        await Promise.race([v.play(), wait(5000).then(() => { throw new Error('play does not start'); })]);
        for (let n = 0; n < 30 && v.currentTime < 0.2; n++) await wait(100);
        out = `${v.currentTime >= 0.2 ? 'plays' : 'BROKEN stands still'} ${v.videoWidth}x${v.videoHeight} ${v.duration.toFixed(1)}s`;
      } catch (e) {
        // The file, or only the first try? The same video once more.
        out = `BROKEN ${e.message} ${v.error?.message || ''}`;
        const again = await Promise.race([v.play().then(() => 'yes', x => x.message), wait(8000).then(() => 'no')]);
        out += `, plays on the second try: ${again} ${v.videoWidth}x${v.videoHeight}`;
      }
      v.remove();
      URL.revokeObjectURL(v.src);
      return out;
    };
    const boxes = async (blob) => {
      const b = new DataView(await blob.arrayBuffer()); const names = [];
      for (let at = 0; at + 8 <= b.byteLength && names.length < 9;) {
        const size = b.getUint32(at);
        names.push(String.fromCharCode(...[4, 5, 6, 7].map(k => b.getUint8(at + k))) + size);
        if (size < 8) break;
        at += size;
      }
      return names.join(' ');
    };
    const kinds = [
      ['camera + sound, in pieces', all, 1000], ['canvas + sound, in pieces', () => [painted(), cam.srcObject.getAudioTracks()[0]], 1000],
      ['camera + sound, at once', all, 0], ['camera copies + sound, in pieces', () => all().map(t => t.clone()), 1000]
    ];
    for (let round = 1; round <= 2; round++) {
      for (const [name, tracks, slice] of kinds) {
        const pieces = []; let end = 'no stop event'; let result = '';
        try {
          const rec = new MediaRecorder(new MediaStream(tracks()), { mimeType: 'video/mp4', videoBitsPerSecond: 12000000 });
          const began = performance.now(); const parts = [];
          rec.ondataavailable = (e) => { parts.push(e.data); pieces.push(`${Math.round(e.data.size / 1024)}K@${((performance.now() - began) / 1000).toFixed(1)}`); };
          rec.onerror = (e) => pieces.push('error ' + (e.error?.name || ''));
          const stopped = new Promise(r => { rec.onstop = r; });
          if (slice) rec.start(slice); else rec.start();
          // The very first one gets longer, to see when it begins at all.
          await wait(round === 1 && name === kinds[0][0] ? 9000 : 2500);
          const t = performance.now(); rec.stop();
          await Promise.race([stopped.then(() => { end = `${Math.round(performance.now() - t)} ms`; }), wait(5000)]);
          const blob = new Blob(parts, { type: 'video/mp4' });
          result = blob.size ? await playable(blob) : 'BROKEN empty';
          if (result.startsWith('BROKEN') && blob.size) result += ' [' + await boxes(blob) + ']';
        } catch (e) { result = 'BROKEN ' + e.name + ' ' + e.message; }
        say(`take ${round}, ${name}: ${result}; pieces ${pieces.join(' ') || 'none'}; stop ${end}`);
      }
    }

    for (const name of ['Golden', 'Original', 'Original', 'Golden', 'Original', 'Original']) {
      chips.find(c => c.textContent === name).click();
      await wait(500);
      $('cam-record').click();
      await until('recording', () => $('cam-record').classList.contains('rec'));
      const freeze = await longestFreeze(4000);
      const pressed = performance.now();
      $('cam-record').click();
      await until('the end of the recording', () => $('cam-review').classList.contains('show') || $('camera-error').classList.contains('show'));
      const stopTook = Math.round(performance.now() - pressed);
      check(`stop with ${name}`, stopTook < 2000, `${stopTook} ms`);
      if (!$('cam-review').classList.contains('show')) {
        check(`record with ${name}`, false, $('camera-error').textContent);
        await wait(2500);
        continue;
      }
      const v = $('cam-playback'); v.muted = true;
      const blob = await (await fetch(v.src)).blob();
      await v.play().catch(e => say('play: ' + e.message));
      await wait(1500);
      check(`record with ${name}`, freeze < 600 && blob.size > 20000 && v.videoWidth > 0 && v.currentTime > 0.3 && colour(v, v.videoWidth, v.videoHeight) > 5,
        `${v.videoWidth}x${v.videoHeight}, ${blob.type}, ${Math.round(blob.size / 1024)} KB, longest pause ${freeze} ms, brightness ${colour(v, v.videoWidth, v.videoHeight)}`);
      $('cam-retake').click();
      await wait(800);
    }
    }
    if (!['picture', 'buttons', 'interview', 'slides'].includes(window.TESTPART)) {
    // The app's own microphone, with a steady tone instead of a real one.
    const list = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices);
    navigator.mediaDevices.enumerateDevices = async () => [...await list(), { kind: 'audioinput', deviceId: 'tone', label: 'Test tone' }];
    $('cam-settings').click();
    await until('the tone in the list', () => [...$('mic-choices').children].some(o => o.textContent === 'Test tone'));
    [...$('mic-choices').children].find(o => o.textContent === 'Test tone').click();
    await wait(300);
    await until('the app microphone', () => !$('cam-record').disabled, 40000);
    check('app microphone opens', document.querySelector('#mic-choices .on')?.textContent === 'Test tone', $('mic-status').textContent + ' level ' + $('mic-level').firstElementChild.style.transform);
    $('cam-record').click();
    await until('recording', () => $('cam-record').classList.contains('rec'));
    await wait(5000);
    $('cam-record').click();
    await until('the end of the recording', () => $('cam-review').classList.contains('show') || $('camera-error').classList.contains('show'));
    try {
      const v = $('cam-playback'); v.muted = true;
      await v.play().catch(() => {});
      await wait(800);
      const ctx = new AudioContext();
      const x = await ctx.decodeAudioData(await (await fetch(v.src)).arrayBuffer());
      const d = x.getChannelData(0), n = Math.round(x.sampleRate / 20);
      let good = 0, all = 0; const bad = [];
      for (let i = x.sampleRate / 2; i + n < d.length - x.sampleRate / 5; i += n) {
        let re = 0, im = 0, en = 0;
        for (let k = 0; k < n; k++) { const q = d[Math.round(i) + k], w = 2 * Math.PI * 440 * k / x.sampleRate; re += q * Math.cos(w); im += q * Math.sin(w); en += q * q; }
        all++;
        if (en > 0.5 && 2 * (re * re + im * im) / n / en > 0.8) good++; else bad.push((i / x.sampleRate).toFixed(2));
      }
      ctx.close();
      check('app microphone in the video', all > 40 && good >= all * 0.95, `${good} of ${all} parts clean, not at ${bad.join(' ') || 'any'}, ${x.duration.toFixed(1)} s, ${$('cam-size').textContent}`);
    } catch (e) { check('app microphone in the video', false, e.name + ' ' + e.message); }
    $('cam-save').click(); // the app moves the sound and prints the result
    await wait(5000);
    $('cam-retake').click();
    await wait(1500);
    // The real way of opening a microphone: one that is not there, then the one in use.
    // The page goes to an ordinary one first, or it would call its own one back.
    [...$('mic-choices').children].find(o => o.textContent === 'Mock audio device 2')?.click();
    await wait(500);
    await until('an ordinary microphone', () => !$('cam-record').disabled);
    await wait(1000);
    const ask = (name) => new Promise((done) => {
      const old = window.teleprompterMic, end = (x) => { window.teleprompterMic = old; clearTimeout(late); done(x); };
      const late = setTimeout(() => end({ why: 'no answer' }), 25000);
      let parts = 0;
      window.teleprompterMic = {
        state: (ok, why, reason) => { if (!ok) end({ why, reason }); },
        sound: (text, rate) => { if (++parts === 60) end({ ok: true, why: `60 parts at ${rate}` }); }
      };
      TeleprompterNative.mic(name);
    });
    let none = null;
    ask('Not there').then(x => { none = x; });
    const froze = await longestFreeze(1500), answered = performance.now();
    await until('an answer', () => none, 30000);
    say(`answer after ${Math.round(performance.now() - answered + 1500)} ms, longest pause ${froze} ms`);
    TeleprompterNative.mic('');
    check('a missing microphone is refused with a reason', !none.ok && /by itself:.*not offered/.test(none.why), JSON.stringify(none));
    const real = (/by itself: ([^,;]*)/.exec(none.why) || [])[1];
    if (real && real !== 'none') {
      const got = await ask(real);
      TeleprompterNative.mic('');
      check('the real microphone gives sound', got.ok, real + ': ' + JSON.stringify(got));
    } else say('this Mac has no real microphone');
    await wait(1000);
    check('microphone list', !$('mic-pick').hidden, [...$('mic-choices').children].map(o => (o.className ? '*' : '') + o.textContent).join(' | '));
    const other = [...$('mic-choices').children].find(o => !o.className);
    if (other) {
      const name = other.textContent;
      other.click();
      await wait(500);
      await until('the microphone', () => !$('cam-record').disabled);
      say('microphone: ' + $('mic-status').textContent);
      check('switch microphone', cam.srcObject && cam.srcObject.getAudioTracks()[0].label === name && document.querySelector('#mic-choices .on')?.textContent === name, name);
    }
    }
  } catch (e) {
    say('FAIL ' + e.message);
  }
  say('slow calls after that: ' + (slow.slice(0, 20).join(', ') || 'none'));
  say('DONE');
})();
