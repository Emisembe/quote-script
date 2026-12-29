/*
 * The demo page: a guided tour, the real member app in a phone frame, and a live view of
 * the Google Sheet the office works in. The real server code runs in this page
 * (browser-gas.js), on made-up demo data. Reloading the page starts again.
 */
{
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---- the server (real Apps Script code on an in-memory Sheet) -----------------------
  const server = createDemoServer(window.COOP_GS_FACTORY);
  server.fn('setupSheets_')();
  server.fn('loadDemo_')();
  const sheet = (name) => server.ss.getSheetByName(name);
  const table = (name) => server.fn('readTable_')(server.fn('TABS')[name]);

  // ---- the phone ------------------------------------------------------------------------
  const phone = $('#phone');
  let phoneN = 0, pendingLogin = null, online = true, phoneRoute = '';
  const toPhone = (msg) => phone.contentWindow && phone.contentWindow.postMessage(msg, '*');
  function freshPhone(login) {
    pendingLogin = login || null;
    online = true; showSignal();
    phone.srcdoc = window.PHONE_HTML.replace('</body>', '<!-- phone ' + (++phoneN) + ' --></body>');
  }
  function setSignal(on) { online = on; showSignal(); toPhone({ type: 'cmd', cmd: 'online', value: on }); }
  function showSignal() {
    $('#signal').textContent = online ? 'Signal' : 'No signal';
    $('#signal').classList.toggle('off', !online);
    $('#sigbtn').textContent = online ? 'Turn signal off' : 'Turn signal on';
  }
  const phoneGo = (hash) => toPhone({ type: 'cmd', cmd: 'go', hash });

  window.addEventListener('message', (e) => {
    if (e.source !== phone.contentWindow) return;
    const m = e.data || {};
    if (m.type === 'api') {
      let text;
      try { text = server.post(m.body); } catch (err) { text = JSON.stringify({ ok: false, message: String(err.message || err) }); }
      toPhone({ type: 'api-result', id: m.id, text });
      const req = JSON.parse(m.body || '{}');
      if (req.action === 'sync' && (req.ops || []).length) note('phone', 'The phone sent ' + req.ops.length + ' saved item' + (req.ops.length > 1 ? 's' : '') + ' to the Sheet.');
      if (req.action === 'login') note('phone', 'The phone logged in. From now on it also works without signal.');
      refreshOffice(true);
    }
    if (m.type === 'phone-ready' && pendingLogin) { const l = pendingLogin; pendingLogin = null; toPhone({ type: 'cmd', cmd: 'login', id: l.id, pin: l.pin, submit: true }); }
    if (m.type === 'phone-confirm') note('phone', 'The phone asks: “' + m.text + '” In this demo the answer is yes.');
    if (m.type === 'phone-route') phoneRoute = m.hash || '';
  });

  // ---- notes beside the phone and the Sheet ------------------------------------------------
  function note(where, text, bad) {
    const box = where === 'phone' ? $('#phonenote') : $('#officenote');
    box.textContent = text; box.className = 'note show' + (bad ? ' bad' : '');
    clearTimeout(box.t); box.t = setTimeout(() => box.classList.remove('show'), where === 'phone' ? 6000 : 15000);
  }

  // ---- the office view (the Google Sheet) ---------------------------------------------------
  const SHOWN = ['Members', 'Batches', 'Daily Records', 'Input Requests', 'Harvests', 'Orders', 'Allocations', 'Buyer Payments', 'Ledger', 'Payout List', 'Buyers', 'Settings'];
  let current = 'Members', snap = {}, fresh = {};
  const cellText = (v) => {
    if (v instanceof Date) {
      const p = (n) => String(n).padStart(2, '0');
      const d = v.getFullYear() + '-' + p(v.getMonth() + 1) + '-' + p(v.getDate());
      return v.getHours() || v.getMinutes() ? d + ' ' + p(v.getHours()) + ':' + p(v.getMinutes()) : d;
    }
    if (typeof v === 'number') return Math.round(v * 100) / 100;
    return v;
  };
  const colName = (n) => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  function tabsShown() { return SHOWN.filter((n) => sheet(n)); }
  function diff(follow) {
    let best = null, bestN = 0;
    fresh = {};
    tabsShown().forEach((n) => {
      const rows = sheet(n).data.map((r) => JSON.stringify((r || []).map(cellText)));
      const old = snap[n] || [];
      const changed = new Set();
      rows.forEach((r, i) => { if (i > 0 && r !== old[i]) changed.add(i); });
      if (snap[n] && changed.size) { fresh[n] = changed; if (changed.size > bestN && n !== 'Settings') { best = n; bestN = changed.size; } }
      snap[n] = rows;
    });
    if (follow && best && $('#follow').checked) current = best;
  }
  function refreshOffice(follow) {
    diff(follow);
    $('#sheettabs').innerHTML = tabsShown().map((n) => '<button class="' + (n === current ? 'on' : '') + (fresh[n] ? ' new' : '') + '" data-tab="' + esc(n) + '">' + esc(n) +
      (fresh[n] ? ' <b>' + fresh[n].size + '</b>' : '') + '</button>').join('');
    const data = sheet(current).data.filter((r) => r && r.some((v) => v !== '' && v != null));
    const width = data.reduce((m, r) => Math.max(m, r.length), 0);
    const head = '<tr><th class="rn"></th>' + Array.from({ length: width }, (_, j) => '<th>' + colName(j) + '</th>').join('') + '</tr>';
    const body = data.map((r, i) => '<tr class="' + (i === 0 ? 'hd' : '') + (fresh[current] && fresh[current].has(i) ? ' fresh' : '') + '"><td class="rn">' + (i + 1) + '</td>' +
      Array.from({ length: width }, (_, j) => { const t = cellText(r[j]); return '<td title="' + esc(t) + '">' + esc(t) + '</td>'; }).join('') + '</tr>').join('');
    $('#grid').innerHTML = '<table>' + head + body + '</table>';
    $('#sheetname').textContent = current;
    fillMenus();
  }
  $('#sheettabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { current = b.dataset.tab; refreshOffice(false); } });

  // ---- the Cooperative menu (real office functions) ------------------------------------------
  const options = (list, val, label) => list.map((x) => '<option value="' + esc(val(x)) + '">' + esc(label(x)) + '</option>').join('');
  function fillMenus() {
    const keep = (id, html) => { const el = $(id), v = el.value; el.innerHTML = html; if ([...el.options].some((o) => o.value === v)) el.value = v; };
    const reqs = table('REQUESTS').filter((r) => r['Status'] === 'Requested' || r['Status'] === 'Approved').reverse();
    keep('#m_req', reqs.length ? options(reqs, (r) => r._row, (r) => r['Request ID'] + ' · ' + r['Member Name'] + ' · ' + r['Qty'] + ' ' + r['Unit'] + ' ' + r['Input Name'] + ' (' + r['Status'] + ')')
      : '<option value="">No open requests: ask for inputs on the phone first</option>');
    keep('#m_order', options(table('ORDERS'), (o) => o['Order ID'], (o) => o['Order ID'] + ' · ' + o['Quantity'] + ' ' + o['Sale Unit'] + ' ' + o['Product'] + ' · ' + o['Status'] +
      (Number(o['Balance Due']) ? ' · owes ' + cellText(o['Balance Due']) : '')));
    keep('#m_member', options(table('MEMBERS').filter((m) => m['Role'] !== 'Officer'), (m) => m['ID'], (m) => m['ID'] + ' · ' + m['Full Name'] + ' · ' + (m['Payment Method'] || '')));
    const methods = String(server.fn('getSetting_')('Payment Methods', 'Cash')).split('|');
    ['#m_paymethod', '#m_outmethod'].forEach((id) => keep(id, options(methods, (x) => x, (x) => x)));
  }
  function office(label, action, tab, prompts) {
    let out;
    try {
      out = server.office(action, prompts);
      const r = out.result;
      const text = typeof r === 'string' ? r : r && r.message ? r.message : out.alerts.join('\n') || 'Done.';
      note('office', label + ': ' + text);
    } catch (err) { note('office', label + ': ' + (err.message || err), true); }
    if (tab) current = tab;
    refreshOffice(!tab);
    toPhone({ type: 'cmd', cmd: 'sync' });   // like the phone's own sync every few minutes
    show('office');
    return out;
  }
  function showDoc(title) {
    const f = server.files[server.files.length - 1];
    if (!f) return;
    $('#doctitle').textContent = title + ' (in real use: a PDF saved in Google Drive)';
    $('#docframe').srcdoc = f.html;
    $('#doc').hidden = false;
  }
  $('#docclose').addEventListener('click', () => { $('#doc').hidden = true; });
  const reqRow = () => Number($('#m_req').value);
  const ACTIONS = {
    approve: () => { if (!reqRow()) return note('office', 'There is no open input request yet. Ask for inputs on the phone first.', true);
      office('Approve request', (run) => run('setRequestStatus_')([reqRow()], 'Approved'), 'Input Requests'); },
    deliverReq: () => { if (!reqRow()) return note('office', 'There is no open input request yet.', true);
      office('Mark delivered', (run) => run('setRequestStatus_')([reqRow()], 'Delivered'), 'Ledger'); },
    share: () => office('Share order among farmers', (run) => run('allocateOrder_')($('#m_order').value), 'Allocations'),
    deliver: () => office('Mark order delivered', (run) => run('deliverOrder_')($('#m_order').value), 'Ledger'),
    invoice: () => { const o = office('Make invoice', (run) => { const f = run('makeInvoice_')($('#m_order').value); return 'Invoice ready: ' + f.getName(); }, 'Orders');
      if (o && o.result) showDoc('Invoice'); },
    pay: () => office('Buyer payment', (run) => run('recordBuyerPayment_')($('#m_order').value, Number($('#m_payamt').value), $('#m_paymethod').value, 'DEMO-' + Date.now().toString().slice(-5), ''), 'Buyer Payments'),
    payout: () => office('Payout', (run) => { run('recordPayout_')($('#m_member').value, Number($('#m_outamt').value), 'Paid by the office', $('#m_outmethod').value, 'DEMO-' + Date.now().toString().slice(-5));
      return 'Paid ' + $('#m_outamt').value + ' to ' + $('#m_member').value + ' by ' + $('#m_outmethod').value + '. Balance now ' + run('memberBalance_')($('#m_member').value) + '.'; }, 'Ledger'),
    statement: () => { const o = office('Statement', (run) => { const f = run('makeStatement_')($('#m_member').value); return 'Statement ready: ' + f.getName(); }, 'Ledger');
      if (o && o.result) showDoc('Member statement'); },
    prepList: () => office('Prepare payout list', (run) => run('preparePayoutList_')(), 'Payout List'),
    recList: () => office('Record payouts from the list', (run) => run('recordPayoutList_')(), 'Payout List')
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (b && ACTIONS[b.dataset.do]) ACTIONS[b.dataset.do]();
  });

  // ---- the tour ----------------------------------------------------------------------------
  const login = (id, pin) => () => { freshPhone({ id, pin }); show('phone'); };
  const go = (hash) => () => { phoneGo(hash); toPhone({ type: 'cmd', cmd: 'sync' }); show('phone'); };
  const pickOrder = (id) => { $('#m_order').value = id; };
  const STEPS = [
    { t: 'How this demo works',
      h: '<p>This page shows the Cooperative Manager with made-up farmers. It has three parts:</p><ul><li><b>The tour</b>: these steps.</li>' +
        '<li><b>The phone</b>: the real member app, as farmers see it on an Android phone.</li><li><b>The office</b>: the Google Sheet that the cooperative’s staff (manager, accountant, sales clerk) work in, with the same <i>Cooperative</i> menu.</li></ul>' +
        '<p>Everything runs inside this page: no internet, no Google account, nothing is saved. Reload the page to start again.</p><p>Changed rows in the Sheet light up yellow, so you can see what each step does.</p>' },
    { t: '1. A farmer logs in',
      h: '<p>The office adds each member in the Sheet and gives them an <b>ID and a 6-digit PIN</b>. The member logs in once; after that the app works without signal.</p>' +
        '<p>Amina keeps broiler chickens. Her login: <b>DEMO-1</b>, PIN <b>111111</b>. Type it yourself, or use the button.</p>',
      a: [['Log in as Amina (chicken farmer)', login('DEMO-1', '111111')]] },
    { t: '2. The home screen',
      h: '<p>The big green button is for the daily record. The other tiles start a new batch, ask for inputs, record a harvest and show orders.</p>' +
        '<p>The pill at the top right says if everything is sent. Look at the <b>Members</b> and <b>Batches</b> tabs in the office view: this is the same data, in the Sheet.</p>',
      a: [['Show the Batches tab', () => { current = 'Batches'; refreshOffice(false); show('office'); }]] },
    { t: '3. Record today',
      h: '<p>Every day the farmer answers a few questions about each batch: for chickens, deaths, feed, weight, health and water. The office decides the questions per product (Record Fields tab).</p>' +
        '<p>Open the form, type a few numbers and tap <b>Save</b>. In the office view, the <b>Daily Records</b> tab gets one row per answer, plus the location.</p>',
      a: [['Open “Record today” on the phone', go('#/record')]] },
    { t: '4. No signal? Nothing is lost',
      h: '<p>Turn the signal off, then save another record. The phone keeps it and shows “Offline (1 saved)”.</p><p>Turn the signal on again: the phone sends it by itself, and it appears in the Sheet. Each saved item has an ID, so nothing is ever counted twice.</p>',
      a: [['Turn signal off', () => { setSignal(false); show('phone'); }], ['Open “Record today”', go('#/record')], ['Turn signal on', () => { setSignal(true); show('phone'); }]] },
    { t: '5. Asking for inputs',
      h: '<p>Farmers ask for chicks, feed, vaccines or seedlings on the phone. The office approves the request and, when it is handed over, marks it delivered: the cost goes on the member’s account (Ledger tab).</p>' +
        '<p>Ask for something on the phone first, then use the office buttons.</p>',
      a: [['Open “Request inputs” on the phone', go('#/request')], ['Office: approve the request', () => ACTIONS.approve()], ['Office: mark it delivered', () => ACTIONS.deliverReq()]] },
    { t: '6. A big order, shared fairly',
      h: '<p>Fresh Market wants <b>1,500 kg of chicken</b> in three weeks. No single farmer has that much. The office clicks one menu item, and the order is shared among all farmers whose chickens are ready in time, in proportion to what each has.</p>' +
        '<p>Then each farmer sees their share on the phone and taps “I can deliver” or “I cannot”.</p>',
      a: [['Office: share order DEMO-ORD1', () => { pickOrder('DEMO-ORD1'); ACTIONS.share(); }], ['Open “Orders” on the phone', go('#/orders')]] },
    { t: '7. Delivery: the farmers are paid',
      h: '<p>After delivery, the office marks the order delivered. Every farmer is credited in the Ledger: their sale minus the cooperative’s commission. The buyer now owes the money, with a due date.</p>',
      a: [['Office: mark DEMO-ORD1 delivered', () => { pickOrder('DEMO-ORD1'); ACTIONS.deliver(); }], ['Open “My account” on the phone', go('#/account')]] },
    { t: '8. The buyer pays, in parts if needed',
      h: '<p>Buyers can pay a deposit, in parts or later. Each payment is recorded with its method (cash, bank, M-Pesa, MoMo ...). The order shows what is still owed. The invoice lists the payments and which farms the produce came from.</p>',
      a: [['Office: buyer pays 3,000 by bank transfer', () => { pickOrder('DEMO-ORD1'); $('#m_payamt').value = 3000; $('#m_paymethod').value = 'Bank transfer'; ACTIONS.pay(); }],
        ['Office: make the invoice', () => { pickOrder('DEMO-ORD1'); ACTIONS.invoice(); }]] },
    { t: '9. Paying the members',
      h: '<p>The cooperative pays members one by one, or all together from a payout list (for a monthly pay day). The payout list can be downloaded and used for a bulk bank or mobile-money payment.</p>' +
        '<p>The member sees every payment in “My account”.</p>',
      a: [['Office: prepare the payout list', () => ACTIONS.prepList()], ['Office: record payouts from the list', () => ACTIONS.recList()], ['Open “My account” on the phone', go('#/account')]] },
    { t: '10. Another farmer, another language',
      h: '<p>Mercy grows oyster mushrooms and uses the app in <b>Kiswahili</b> (set in her row of the Members tab). The same app adapts: kilos picked go straight into the cooperative store.</p>' +
        '<p>A hotel order for 30 kg of mushrooms in two days is shared from what is already picked and in store.</p>',
      a: [['Log in as Mercy (mushrooms, Kiswahili)', login('DEMO-5', '555555')], ['Office: share order DEMO-ORD2', () => { pickOrder('DEMO-ORD2'); ACTIONS.share(); }], ['Open “Orders” on the phone', go('#/orders')]] },
    { t: '11. A field officer records for others',
      h: '<p>Daniel is a field officer. Peter, a cabbage farmer, has no smartphone, so Daniel records for him on his own phone: at the top of the home screen he chooses <b>Working for: Peter</b>.</p>' +
        '<p>He can add a photo (any picture from this computer or phone) and the location. In the Sheet, the record is Peter’s, and “Recorded By” shows Daniel.</p>',
      a: [['Log in as Daniel (field officer)', login('DEMO-6', '666666')], ['Choose “Working for: Peter”', () => { toPhone({ type: 'cmd', cmd: 'select', sel: '#acting', value: 'DEMO-4' }); show('phone'); }], ['Open “Record today” for Peter', go('#/record')]] },
    { t: 'What happens in real use',
      h: '<ul><li>The Sheet is a real Google Sheet in the cooperative’s Google account. The code you see working here is pasted into it (Extensions > Apps Script).</li>' +
        '<li>Members open the app link in Chrome on their Android phones and add it to the home screen.</li><li>Everything typed on the phones lands in the Sheet, and stays there.</li></ul>' +
        '<p>The step-by-step setup is in the guide, in the <b>Cooperative Manager</b> folder in Google Drive (folder “1 Guide”).</p>' }
  ];
  let step = 0;
  function renderStep() {
    const s = STEPS[step];
    $('#steps').innerHTML = STEPS.map((x, i) => '<button class="' + (i === step ? 'on' : i < step ? 'done' : '') + '" data-step="' + i + '" aria-label="Step ' + i + ': ' + esc(x.t) + '"></button>').join('');
    $('#steptitle').textContent = s.t;
    $('#stepbody').innerHTML = s.h;
    $('#stepactions').innerHTML = (s.a || []).map((a, i) => '<button class="btn" data-act="' + i + '">' + esc(a[0]) + '</button>').join('');
    $('#prev').disabled = step === 0;
    $('#next').textContent = step === STEPS.length - 1 ? 'Start again' : 'Next';
  }
  $('#stepactions').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) STEPS[step].a[Number(b.dataset.act)][1](); });
  $('#steps').addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) { step = Number(b.dataset.step); renderStep(); } });
  $('#prev').addEventListener('click', () => { if (step > 0) { step--; renderStep(); } });
  $('#next').addEventListener('click', () => { if (step < STEPS.length - 1) step++; else location.reload(); renderStep(); window.scrollTo({ top: 0 }); });
  $('#sigbtn').addEventListener('click', () => setSignal(!online));
  $('#newphone').addEventListener('click', () => { freshPhone(null); note('phone', 'A fresh phone: log in with any demo ID and PIN (DEMO-1 to DEMO-6, PIN 111111 to 666666).'); });

  // ---- small screens: one part at a time ------------------------------------------------------
  function show(part) {
    document.body.dataset.part = part;
    document.querySelectorAll('#parts button').forEach((b) => b.classList.toggle('on', b.dataset.part === part));
  }
  $('#parts').addEventListener('click', (e) => { const b = e.target.closest('[data-part]'); if (b) show(b.dataset.part); });

  freshPhone(null);
  refreshOffice(false);
  renderStep();
  show('tour');
}
