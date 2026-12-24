// ── ADD A CONTACT (a form, instead of typing into the tab) ──

function openAddContact() {
  outGuard_();
  setupOutreachTabsQuiet_();
  const html = HtmlService.createHtmlOutput(OUT_ADD_HTML).setWidth(560).setHeight(720);
  SpreadsheetApp.getUi().showModalDialog(html, 'Add a Contact');
}

function outreachAddData() {
  outGuard_();
  const groups = {}, countries = {};
  outAllRows_(OUT_TAB_CONTACTS).forEach(function(r) {
    const g = String(r[8] || '').trim(); if (g) groups[g] = true;
    const c = String(r[6] || '').trim(); if (c) countries[c] = true;
  });
  outRows_(SHEET_SUBMISSIONS, 7).forEach(function(r) { const c = String(r[6] || '').trim(); if (c) countries[c] = true; });
  return {
    groups: Object.keys(groups).sort(),
    countries: Object.keys(countries).sort(),
    langs: OUT_LANGS.map(function(L) { return { code: L[0], name: L[1] }; })
  };
}

// c: { name, email, phone, company, country, city, group, ok ('Yes'/'No'), notes, lang }
function outreachAddContact(c) {
  outGuard_();
  c = c || {};
  const p = {
    name:    outClean_(c.name, 120),
    email:   outNormEmail_(outClean_(c.email, 200)),
    phone:   outClean_(c.phone, 40),
    company: outClean_(c.company, 120),
    country: outClean_(c.country, 80),
    city:    outClean_(c.city, 80),
    group:   outClean_(c.group, 80),
    ok:      c.ok === 'Yes' ? 'Yes' : (c.ok === 'No' ? 'No' : ''),
    notes:   outClean_(c.notes, 1000),
    lang:    outLangCode_(c.lang) || ''
  };
  if (!p.name) return { ok: false, field: 'name', msg: 'Write the person\'s name first.' };
  if (!p.email && !p.phone) return { ok: false, field: 'email', msg: 'Add an email or a phone number, so you can reach them.' };
  if (p.email && !outValidEmail_(p.email)) return { ok: false, field: 'email', msg: 'This email does not look right: ' + p.email };
  if (!p.ok) return { ok: false, field: 'ok', msg: 'Choose Yes or No: has this person agreed to get your emails?' };
  const shownName = p.name;
  // Spreadsheet safety: text that starts with = + - @ is shown as text, never run as a formula.
  // (A phone number like +254 ... stays as it is: the Phone column is plain text.)
  ['name', 'company', 'country', 'city', 'group', 'notes'].forEach(function(k) {
    if (/^[=+\-@]/.test(p[k])) p[k] = "'" + p[k];
  });
  if (/^[=@]/.test(p.phone)) p.phone = "'" + p.phone;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, msg: 'The Sheet is busy. Try again in a moment.' };
  try {
    setupOutreachTabsQuiet_();
    const con = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_CONTACTS);
    const rows = outAllRows_(OUT_TAB_CONTACTS);
    if (p.email) {
      for (let i = 0; i < rows.length; i++) {
        if (outNormEmail_(rows[i][3]) === p.email) {
          return { ok: false, field: 'email', msg: p.email + ' is already on the Contacts tab: ' + (String(rows[i][2]).trim() || 'no name') +
            (rows[i][0] ? ' (' + rows[i][0] + ', row ' + (i + 2) + ')' : ' (row ' + (i + 2) + ')') + '. Change that row instead.' };
        }
      }
    }
    // Write into the first row after the last person (never over someone).
    let last = 1;
    rows.forEach(function(r, i) { if (r.slice(0, 15).some(function(v) { return String(v).trim() !== ''; })) last = i + 2; });
    const rowNo = last + 1;
    con.getRange(rowNo, 5).setNumberFormat('@');
    con.getRange(rowNo, 1, 1, 15).setValues([['', new Date(), p.name, p.email, p.phone, p.company, p.country, p.city, p.group, p.ok, p.notes, '', '', '', p.lang]]);
    outSyncContacts_();
    const id = String(con.getRange(rowNo, 1).getValue());
    const lead = String(con.getRange(rowNo, 12).getValue());
    let msg = 'Added ' + shownName + ' (' + id + ').';
    if (lead) msg += ' They also filled in your form: ' + lead + '.';
    if (p.email && outBlockedSet_()[p.email]) msg += ' Note: this email is on your Do Not Email list, so they get no batch emails.';
    else if (p.ok === 'No') msg += ' "OK to Email" is No, so they get no batch emails until you change it to Yes.';
    return { ok: true, msg: msg, id: id, row: rowNo };
  } finally {
    lock.releaseLock();
  }
}

