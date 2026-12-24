// ── TODAY TAB  (what needs you today) ──────────────────────

// From the window and the menu (checked), and from the open trigger (outRefreshToday_ directly).
function refreshToday(silent) {
  outGuard_();
  return outRefreshToday_(silent);
}

function outRefreshToday_(silent) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(OUT_TAB_TODAY);
  if (!sh) sh = ss.insertSheet(OUT_TAB_TODAY, 0);
  sh.clear();

  const tz = outTz_();
  const now = new Date();
  const today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const subs = outRows_(SHEET_SUBMISSIONS, 21);
  const active = subs.filter(function(r) {
    const s = String(r[18] || '').trim() || 'New';
    return s !== STATUS_LOST && s !== STATUS_DONE;
  });
  const comm = function(v) { return (typeof COMM_METHOD_LABELS !== 'undefined' && COMM_METHOD_LABELS[v]) || v || ''; };

  // Follow-ups: overdue first, then today, then the next 7 days.
  const follow = [];
  let overdue = 0, dueToday = 0, next7 = 0, noDate = 0;
  active.forEach(function(r) {
    const day = outDay_(r[12], tz);
    if (!day) { noDate++; return; }
    const diff = outDaysBetween_(today, day);
    if (diff < 0) overdue++; else if (diff === 0) dueToday++; else if (diff <= 7) next7++; else return;
    follow.push([day, diff < 0 ? (-diff) + ' days late' : diff === 0 ? 'Today' : 'In ' + diff + ' days',
      r[0], r[2], r[17], String(r[18] || '') || 'New', comm(r[11]), String(r[4]), r[3]]);
  });
  follow.sort(function(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

  // New leads nobody has picked up yet (Status still "New"), oldest first.
  const waiting = active.filter(function(r) { return (String(r[18] || '').trim() || 'New') === 'New'; })
    .map(function(r) {
      const got = outDay_(r[1], tz);
      return [got, got ? outDaysBetween_(got, today) + ' days' : '', r[0], r[2], r[6], String(r[9]).slice(0, 80), comm(r[11]), String(r[4]), r[3]];
    })
    .sort(function(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

  // Email numbers.
  const contacts = outRows_(OUT_TAB_CONTACTS, 12).filter(function(r) { return String(r[2]).trim() || String(r[3]).trim(); });
  const okContacts = contacts.filter(function(r) { return String(r[9]).trim() === 'Yes'; }).length;
  const turned = contacts.filter(function(r) { return String(r[11]).trim(); }).length;
  const logRows = outRows_(OUT_TAB_LOG, 7);
  const d30 = new Date(now.getTime() - 30 * 86400000);
  const sent30 = logRows.filter(function(r) { return r[6] === 'Sent' && new Date(r[0]) >= d30; }).length;
  const blocked = outRows_(OUT_TAB_DNE, 1).length;
  const camp = {};
  logRows.forEach(function(r) {
    if (r[6] === 'Test') return;
    const k = String(r[1]); camp[k] = camp[k] || { sent: 0, failed: 0, last: null };
    if (r[6] === 'Sent') camp[k].sent++; else camp[k].failed++;
    const t = new Date(r[0]); if (!camp[k].last || t > camp[k].last) camp[k].last = t;
  });
  const campRows = Object.keys(camp).map(function(k) {
    return [k, camp[k].sent, camp[k].failed, Utilities.formatDate(camp[k].last, tz, 'dd MMM yyyy HH:mm')];
  }).sort(function(a, b) { return a[3] < b[3] ? 1 : -1; }).slice(0, 8);

  // ── Layout ──
  const W = 9;
  sh.getRange(1, 1, 1, W).setValue('Today  |  ' + Utilities.formatDate(now, tz, 'EEEE, dd MMMM yyyy'))
    .setFontSize(18).setFontWeight('bold').setFontColor(OUT_NAVY);
  sh.getRange(2, 1, 1, W)
    .setValue('What needs you today. Updates when you open the Sheet, or via EFIC Outreach -> Refresh Today Tab. Last update ' +
      Utilities.formatDate(now, tz, 'HH:mm') + '.')
    .setFontColor(OUT_GREY).setFontSize(10);

  const kpis = [
    ['Overdue follow-ups', overdue], ['Follow-ups today', dueToday], ['Next 7 days', next7],
    ['New leads waiting', waiting.length], ['Active leads, no follow-up date', noDate],
    ['Contacts OK to email', okContacts + ' / ' + contacts.length], ['Contacts now leads', turned],
    ['Emails sent (30 days)', sent30], ['Do Not Email', blocked]
  ];
  sh.getRange(4, 1, 1, W).setValues([kpis.map(function(k) { return k[0]; })])
    .setFontSize(9).setFontWeight('bold').setFontColor(OUT_GREY).setWrap(true);
  sh.getRange(5, 1, 1, W).setValues([kpis.map(function(k) { return k[1]; })])
    .setFontSize(22).setFontWeight('bold').setFontColor(OUT_NAVY).setHorizontalAlignment('left');
  sh.getRange(4, 1, 2, W).setBackground(OUT_OFFWHITE);
  sh.setRowHeight(5, 42);

  let row = 7;
  function section(title, hdrs, data, empty) {
    sh.getRange(row, 1, 1, W).setValue(title).setFontSize(13).setFontWeight('bold').setFontColor(OUT_NAVY);
    row++;
    sh.getRange(row, 1, 1, hdrs.length).setValues([hdrs]).setBackground(OUT_NAVY).setFontColor(OUT_GOLD).setFontWeight('bold');
    row++;
    if (!data.length) {
      sh.getRange(row, 1, 1, W).setValue(empty).setFontColor(OUT_GREY);
      row += 2;
      return row - 2;
    }
    const shown = data.slice(0, 40);
    sh.getRange(row, 1, shown.length, hdrs.length).setNumberFormat('@').setValues(shown);
    const first = row;
    row += shown.length;
    if (data.length > shown.length) {
      sh.getRange(row, 1, 1, W).setValue('+ ' + (data.length - shown.length) + ' more on the Submissions tab').setFontColor(OUT_GREY);
      row++;
    }
    row++;
    return first;
  }

  const fFirst = section('Follow-ups due  (overdue first, then the next 7 days)',
    ['Follow-Up Date', 'When', 'Client Number', 'Name', 'Stage', 'Status', 'Contact By', 'Phone', 'Email'],
    follow, 'Nothing due. Well done.');
  follow.slice(0, 40).forEach(function(f, i) {
    if (/late/.test(f[1])) sh.getRange(fFirst + i, 1, 1, W).setFontWeight('bold').setBackground(OUT_OFFWHITE);
  });
  section('New leads waiting for a first reply  (Status is still "New", oldest first)',
    ['Received', 'Waiting', 'Client Number', 'Name', 'Country', 'Services', 'Contact By', 'Phone', 'Email'],
    waiting, 'No new leads waiting.');
  section('Recent batch emails', ['Campaign', 'Sent', 'Failed', 'Last Sent'], campRows,
    'No batch emails yet. Use EFIC Outreach -> Send Batch Email.');

  [120, 110, 170, 170, 150, 120, 110, 140, 220].forEach(function(w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setFrozenRows(5);
  if (!silent) {
    try { SpreadsheetApp.getUi().alert('Today tab updated.'); } catch (e) { /* no UI */ }
  }
  return { overdue: overdue, dueToday: dueToday, next7: next7, waiting: waiting.length, noDate: noDate, sent30: sent30 };
}


