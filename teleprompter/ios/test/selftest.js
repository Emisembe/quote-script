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
    $('start-camera-btn').click();
    const cam = $('camera-bg');
    await until('camera', () => cam.videoWidth > 0);
    await wait(1000);
    const st = cam.srcObject.getVideoTracks()[0].getSettings();
    say(`camera picture ${cam.videoWidth}x${cam.videoHeight}, track ${st.width}x${st.height}, frame callback ${!!cam.requestVideoFrameCallback}`);

    // Which upload format is slow here?
    const gl = document.createElement('canvas').getContext('webgl');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const f of ['RGB', 'RGBA']) {
      const t = performance.now();
      for (let i = 0; i < 10; i++) { gl.texImage2D(gl.TEXTURE_2D, 0, gl[f], gl[f], gl.UNSIGNED_BYTE, cam); gl.finish(); }
      say(`upload ${f}: ${((performance.now() - t) / 10).toFixed(1)} ms each, error ${gl.getError()}`);
    }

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
    let slowest = 0, slowestName = '';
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
    check('every button, back and forth', slowest < 400, `slowest ${Math.round(slowest)} ms, ${slowestName}`);

    // Which kinds of recording work here at all?
    chips.find(c => c.textContent === 'Golden').click();
    await wait(1500);
    say(`audio track ${cam.srcObject.getAudioTracks()[0]?.readyState}, muted ${cam.srcObject.getAudioTracks()[0]?.muted}; video muted ${cam.srcObject.getVideoTracks()[0].muted}`);
    const painted = () => $('cam-canvas').captureStream(30).getVideoTracks()[0];
    const sound = () => cam.srcObject.getAudioTracks();
    for (const [name, tracks] of [
      ['camera + sound', () => cam.srcObject.getTracks()], ['camera only', () => cam.srcObject.getVideoTracks()],
      ['canvas + sound', () => [painted(), ...sound()]], ['canvas only', () => [painted()]], ['sound only', sound]
    ]) {
      const sizes = []; let ended = 'no stop event';
      try {
        const rec = new MediaRecorder(new MediaStream(tracks()), name === 'sound only' ? {} : { mimeType: 'video/mp4', videoBitsPerSecond: 8000000 });
        rec.ondataavailable = (e) => sizes.push(e.data.size);
        rec.onerror = (e) => { sizes.push('error ' + (e.error?.name || '')); };
        const stopped = new Promise(r => { rec.onstop = r; });
        rec.start(1000);
        await wait(3000);
        const t = performance.now(); rec.stop();
        await Promise.race([stopped.then(() => { ended = `stopped in ${Math.round(performance.now() - t)} ms`; }), wait(8000)]);
      } catch (e) { ended = e.name + ' ' + e.message; }
      say(`recorder, ${name}: pieces ${sizes.join(',') || 'none'}; ${ended}`);
    }

    for (const name of ['Golden', 'Original']) {
      chips.find(c => c.textContent === name).click();
      await wait(500);
      $('cam-record').click();
      await until('recording', () => $('cam-record').classList.contains('rec'));
      const freeze = await longestFreeze(4000);
      const pressed = performance.now();
      $('cam-record').click();
      await until('the end of the recording', () => $('cam-review').classList.contains('show') || $('camera-error').classList.contains('show'));
      say(`stop took ${Math.round(performance.now() - pressed)} ms`);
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
    check('microphone list', !$('mic-pick').hidden, [...$('mic-choices').children].map(o => (o.className ? '*' : '') + o.textContent).join(' | '));
    const other = [...$('mic-choices').children].find(o => !o.className);
    if (other) {
      const name = other.textContent;
      other.click();
      await wait(2500);
      check('switch microphone', cam.srcObject && cam.srcObject.getAudioTracks()[0].label === name && document.querySelector('#mic-choices .on')?.textContent === name, name);
    }
  } catch (e) {
    say('FAIL ' + e.message);
  }
  say('DONE');
})();
