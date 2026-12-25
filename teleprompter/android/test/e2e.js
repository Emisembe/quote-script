// Drives the real app on an emulator: record, save, and check the video landed in the Gallery.
const { _android } = require('playwright-core');
const fs = require('fs');
const PKG = 'io.github.emisembe.teleprompter';
const check = (name, ok, extra = '') => { console.log(ok ? 'PASS' : 'FAIL', name, extra); if (!ok) process.exitCode = 1; };
(async () => {
  const [device] = await _android.devices();
  if (!device) throw new Error('the emulator is offline');
  const sh = async (c) => (await device.shell(c)).toString();
  const shot = async (n) => fs.writeFileSync(`shots/${n}.png`, await device.screenshot());
  fs.mkdirSync('shots', { recursive: true });
  await sh(`pm grant ${PKG} android.permission.CAMERA`);
  await sh(`pm grant ${PKG} android.permission.RECORD_AUDIO`);
  await sh(`am start -n ${PKG}/.MainActivity --ez bundled true`);
  await new Promise(r => setTimeout(r, 12000)); // first start is slow; attach once the page has settled
  await shot('0-start');
  const page = await (await device.webView({ pkg: PKG }, { timeout: 60000 })).page();
  let said = '';
  page.on('console', m => { said += m.text() + '\n'; });
  await page.waitForSelector('#start-camera-btn', { timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot('1-editor');
  check('secure page with camera access', await page.evaluate(() => isSecureContext && !!navigator.mediaDevices));
  check('no install tip inside the app', await page.evaluate(() => document.getElementById('install-panel').hidden));
  await page.evaluate(() => document.getElementById('start-camera-btn').click());
  await page.waitForFunction(() => document.getElementById('camera-bg').videoWidth > 0, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot('2-camera');
  await page.evaluate(() => document.getElementById('cam-settings').click());
  await page.waitForTimeout(800);
  await shot('2b-settings');
  const layout = () => page.evaluate((() => {
    const p = document.getElementById('cam-panel'), r = p.getBoundingClientRect(), v = document.getElementById('camera-bg'), b = v.getBoundingClientRect();
    const k = Math.max(b.width / v.videoWidth, b.height / v.videoHeight), m = document.querySelector('#cam-grid path').getScreenCTM();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), screen: innerHeight, room: p.scrollHeight - p.clientHeight, at: Math.round(p.scrollTop),
      off: Math.max(Math.abs(m.a * v.videoWidth / 3 + m.e - (b.left + b.width / 2 - v.videoWidth * k / 6)), Math.abs(m.d * v.videoHeight / 3 + m.f - (b.top + b.height / 2 - v.videoHeight * k / 6))),
      grid: getComputedStyle(document.getElementById('cam-grid')).display };
  }));
  const before = await layout();
  check('settings fit on the screen', before.top >= 0 && before.bottom <= before.screen, JSON.stringify(before));
  check('grid on the thirds of the picture', before.grid === 'block' && before.off < 2);
  // A real finger, up the middle of the screen.
  const [, wide, high] = (await sh('wm size')).match(/(\d+)x(\d+)\s*$/).map(Number);
  for (let i = 0; i < 6; i++) { await sh(`input swipe ${wide >> 1} ${Math.round(high * 0.6)} ${wide >> 1} ${Math.round(high * 0.25)} 300`); await page.waitForTimeout(500); }
  const after = await layout();
  await shot('2c-scrolled');
  check('settings scroll to the end by finger', after.room <= 0 || after.at >= after.room - 2, JSON.stringify(after));
  const mics = await page.evaluate(() => document.getElementById('mic-pick').hidden ? [] : [...document.getElementById('mic-choices').children].map(o => o.textContent));
  check('microphone list shown', mics.length > 0, mics.join(' | '));
  await page.evaluate(() => {
    document.querySelector('#mic-choices button:last-child').click();
  });
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => !document.getElementById('cam-record').disabled, null, { timeout: 15000 });
  check('chosen microphone is on', await page.evaluate(() => document.getElementById('camera-bg').srcObject.getAudioTracks()[0].readyState === 'live'));
  check('better sound is on and runs', await page.evaluate(() => !document.getElementById('voice-row').hidden && document.getElementById('voice-clean').checked) && !/stays as it is/.test(said), said.slice(0, 200));
  // Interview: both cameras in one video where the phone can do it. Where it can't,
  // it has to say so and go on with one camera.
  await page.evaluate(() => document.getElementById('cam-duo').click());
  const outcome = await page.waitForFunction(() => {
    if (document.getElementById('camera-error').classList.contains('show')) return 'no: ' + document.getElementById('camera-error').textContent;
    return document.getElementById('duo-canvas').classList.contains('on') && !document.getElementById('cam-record').disabled && 'both';
  }, null, { timeout: 30000 }).then(h => h.jsonValue(), () => 'no answer');
  await page.waitForTimeout(1500);
  await shot('2d-interview');
  check('interview answers', outcome === 'both' || /one camera at a time|two cameras/.test(outcome), outcome);
  if (outcome === 'both') {
    await page.evaluate(() => document.getElementById('cam-record').click());
    await page.waitForSelector('#cam-record.rec', { timeout: 15000 });
    await page.waitForTimeout(4000);
    await page.evaluate(() => document.getElementById('cam-record').click());
    await page.waitForSelector('#cam-review.show', { timeout: 60000 });
    await page.waitForTimeout(1500);
    const film = await page.evaluate(() => { const v = document.getElementById('cam-playback'); return [v.videoWidth, v.videoHeight].join('x'); });
    check('interview video has a picture', film === '1080x1920' || film === '1920x1080', film);
    page.once('dialog', d => d.accept());
    await page.evaluate(() => { window.confirm = () => true; document.getElementById('cam-retake').click(); });
    await page.evaluate(() => document.getElementById('duo-off').click());
  }
  await page.waitForFunction(() => document.getElementById('camera-bg').videoWidth > 0 && !document.getElementById('cam-record').disabled, null, { timeout: 30000 });
  check('one camera goes on afterwards', true);
  // A picture instead of the guest: works with one camera.
  check('this app can offer pictures', await page.evaluate(() => TeleprompterNative.pictures()));
  await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 900 }), pen = c.getContext('2d');
    pen.fillStyle = '#c8281e'; pen.fillRect(0, 0, 1200, 900);
    const files = new DataTransfer();
    files.items.add(new File([await new Promise(done => c.toBlob(done))], 'red.png', { type: 'image/png' }));
    document.getElementById('pic-file').files = files.files;
    document.getElementById('pic-file').dispatchEvent(new Event('change'));
  });
  await page.waitForFunction(() => document.getElementById('duo-canvas').classList.contains('on') && !document.getElementById('cam-record').disabled, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot('2e-picture');
  const spot = await page.evaluate(() => { const c = document.getElementById('duo-canvas'); return [...c.getContext('2d').getImageData(c.width / 2, c.height / 4, 1, 1).data].slice(0, 3).join(); });
  check('the picture is on top', /^(19\d|20\d),[34]\d,[23]\d$/.test(spot), spot);
  await page.evaluate(() => document.getElementById('pic-off').click());
  await page.waitForFunction(() => !document.getElementById('duo-canvas').classList.contains('on') && !document.getElementById('cam-record').disabled, null, { timeout: 30000 });
  // A Bluetooth selfie button presses "volume up".
  await sh('input keyevent 24');
  await page.waitForTimeout(1500);
  const went = await page.evaluate(() => document.getElementById('cam-scroll').textContent);
  await sh('input keyevent 24');
  await page.waitForTimeout(1000);
  const held = await page.evaluate(() => document.getElementById('cam-scroll').textContent);
  check('Bluetooth button starts and pauses', went === 'Pause' && held === 'Scroll', `${went}, ${held}`);
  await page.evaluate(() => document.querySelector('#look-chips button:nth-child(3)').click());
  await page.evaluate(() => document.getElementById('cam-record').click());
  await page.waitForSelector('#cam-record.rec', { timeout: 15000 });
  await page.waitForTimeout(5000);
  await shot('3-recording');
  await page.evaluate(() => document.getElementById('cam-record').click());
  await page.waitForSelector('#cam-review.show', { timeout: 60000 });
  const size = await page.evaluate(async () => (await (await fetch(document.getElementById('cam-playback').src)).blob()).size);
  await shot('4-review');
  await page.evaluate(() => document.getElementById('cam-save').click());
  await page.waitForTimeout(6000);
  await shot('5-saved');
  const row = await sh('content query --uri content://media/external/video/media --projection _display_name:_size:relative_path:is_pending:duration');
  console.log(row.trim());
  check('video in Gallery, complete', row.includes('Movies/Teleprompter') && row.includes(`_size=${size}`) && row.includes('is_pending=0'), size);
  await sh('input keyevent 4');
  await page.waitForTimeout(1500);
  await sh('input keyevent 4');
  await page.waitForTimeout(1500);
  check('back button returns to the editor', await page.evaluate(() => document.getElementById('editor-view').classList.contains('active')));
  await device.close();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
