/**
 * Cooperative Manager: member login with ID + PIN (no Google account needed).
 *
 * Follows the ID + PIN access pattern: readable unique IDs, 6-digit PINs that
 * never start with 0 and are stored as text, one email = one member (checked
 * under a lock), throttled failures that never say which part was wrong, and
 * credentials emailed once.
 *
 * One change for an offline app: after a correct PIN the phone receives a
 * long random login token, so a farmer can record data without signal and
 * sync later without typing the PIN every time. Only a SHA-256 hash of the
 * token is stored (Devices tab). Resetting a PIN, suspending a member or
 * setting a device row to "Revoked" logs that phone out at its next sync.
 */
var ACCESS = {
  ID_PREFIX: 'MEM',
  PIN_LENGTH: 6,
  MAX_FAILS: 5,             // per ID, then locked for LOCK_SECONDS
  MAX_FAILS_GLOBAL: 50,     // all IDs together
  LOCK_SECONDS: 600
};
var EMAIL_RX = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

// ---- generation -------------------------------------------------------------
function generatePin_() {
  var digits = '';
  while (digits.length < ACCESS.PIN_LENGTH + 4) digits += Utilities.getUuid().replace(/\D/g, '');
  digits = digits.replace(/^0+/, '');
  return digits.slice(0, ACCESS.PIN_LENGTH);
}

function nextMemberId_(existingUpper) {
  var base = ACCESS.ID_PREFIX + '-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');
  var id = base, n = 1;
  while (existingUpper.indexOf(id.toUpperCase()) !== -1) { n++; id = base + '-' + n; }
  return id;
}

// ---- registry ---------------------------------------------------------------
function getMembers_() {
  return readTable_(TABS.MEMBERS).map(function (r) {
    return {
      row: r._row,
      id: String(r['ID']).trim(),
      name: String(r['Full Name'] || ''),
      email: String(r['Email'] || '').trim().toLowerCase(),
      pin: String(r['PIN'] || '').trim(),
      status: String(r['Status'] || ''),
      credSent: r['Credentials Sent'] || '',
      phone: String(r['Phone'] || ''),
      location: String(r['Location'] || ''),
      products: String(r['Products'] || '').toUpperCase().split(/[,;\s]+/).filter(String),
      capacity: num_(r['Capacity per Cycle']),
      role: /^o/i.test(String(r['Role'] || '').trim()) ? 'Officer' : 'Member',
      officerIds: String(r['Officer ID'] || '').toUpperCase().split(/[,;\s]+/).filter(String),
      language: String(r['Language'] || '').trim(),
      payMethod: String(r['Payment Method'] || '').trim(),
      payAccount: String(r['Payment Account'] || '').trim()
    };
  });
}

function findMember_(id) {
  var k = (id || '').toString().trim().toUpperCase();
  if (!k) return null;
  return getMembers_().filter(function (p) { return p.id.toUpperCase() === k; })[0] || null;
}

/**
 * Fills ID, PIN, Status and Joined for every Members row that has a name but
 * no ID yet. Refuses duplicate emails. Runs under a lock.
 * Returns {created: n, problems: [text]}.
 */
function completeNewMembers_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw trErr_('off_busy');
  var created = 0, problems = [];
  try {
    var sh = sheet_(TABS.MEMBERS), n = sh.getLastRow() - 1, w = TABS.MEMBERS.headers.length;
    if (n < 1) return { created: 0, problems: [] };
    var data = sh.getRange(2, 1, n, w).getValues();
    var C = function (h) { return col_(TABS.MEMBERS, h) - 1; };
    var ids = data.map(function (r) { return String(r[C('ID')]).trim().toUpperCase(); }).filter(String);
    var emails = {};
    data.forEach(function (r) {
      var e = String(r[C('Email')]).trim().toLowerCase();
      if (e && r[C('ID')]) emails[e] = String(r[C('ID')]);
    });
    data.forEach(function (r, i) {
      var name = plainText_(r[C('Full Name')]).replace(/\s+/g, ' ');
      if (r[C('ID')] || !name) return;
      var email = String(r[C('Email')]).trim().toLowerCase();
      if (email && !EMAIL_RX.test(email)) { problems.push(tr_('off_bad_email', { row: i + 2, email: email })); return; }
      var shared = /shared email/i.test(String(r[C('Notes')]));
      if (email && emails[email] && !shared) {
        problems.push(tr_('off_email_taken', { row: i + 2, email: email, id: emails[email] }));
        return;
      }
      var id = nextMemberId_(ids);
      ids.push(id.toUpperCase());
      if (email) emails[email] = id;
      r[C('ID')] = id;
      r[C('Full Name')] = name;
      r[C('PIN')] = generatePin_();
      if (!r[C('Status')]) r[C('Status')] = 'Active';
      if (!r[C('Joined')]) r[C('Joined')] = today_();
      if (!r[C('Role')]) r[C('Role')] = 'Member';
      r[C('Products')] = String(r[C('Products')] || '').toUpperCase();
      created++;
    });
    if (created) {
      sh.getRange(2, col_(TABS.MEMBERS, 'ID'), n, 1).setNumberFormat('@');
      sh.getRange(2, col_(TABS.MEMBERS, 'PIN'), n, 1).setNumberFormat('@');
      sh.getRange(2, 1, n, w).setValues(data);
    }
  } finally { lock.releaseLock(); }
  return { created: created, problems: problems };
}

// ---- PIN check (login only; later calls use the device token) -----------------
function verifyPin_(id, pin) {
  id = (id || '').toString().trim().toUpperCase(); pin = (pin || '').toString().trim();
  if (!id || !pin) return { ok: false, message: tr_('srv_enter_both') };
  var c = CacheService.getScriptCache();
  if (parseInt(c.get('fail_' + id) || '0', 10) >= ACCESS.MAX_FAILS ||
      parseInt(c.get('fail__all') || '0', 10) >= ACCESS.MAX_FAILS_GLOBAL)
    return { ok: false, message: tr_('srv_too_many', { n: Math.round(ACCESS.LOCK_SECONDS / 60) }) };
  var p = findMember_(id);
  if (!p || !p.pin || p.pin !== pin) {
    c.put('fail_' + id, String(parseInt(c.get('fail_' + id) || '0', 10) + 1), ACCESS.LOCK_SECONDS);
    c.put('fail__all', String(parseInt(c.get('fail__all') || '0', 10) + 1), ACCESS.LOCK_SECONDS);
    return { ok: false, message: tr_('srv_wrong') };
  }
  if (p.status !== 'Active') return { ok: false, message: tr_('srv_inactive') };
  c.remove('fail_' + id);
  return { ok: true, person: p };
}

// ---- device tokens -----------------------------------------------------------------
function issueToken_(memberId, device) {
  var raw = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var days = parseInt(getSetting_('Login Days', '180'), 10) || 180;
  var now = new Date(), lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (e) { throw trErr_('srv_busy'); }
  try {   // two phones logging in at the same moment must not write the same row
    appendRows_(TABS.DEVICES, [[sha256Hex_(raw), memberId, plainText_(device).slice(0, 80), now, now, addDays_(now, days), 'Active']]);
  } finally { lock.releaseLock(); }
  return raw;
}

function verifyToken_(token) {
  var fail = { ok: false, code: 'AUTH', message: tr_('srv_login_again') };
  if (!token || String(token).length < 32) return fail;
  var hash = sha256Hex_(String(token));
  var dev = readTable_(TABS.DEVICES).filter(function (d) { return d['Token Hash'] === hash; })[0];
  if (!dev || dev['Status'] !== 'Active') return fail;
  var exp = toDate_(dev['Expires']);
  if (exp && exp.getTime() < Date.now()) return fail;
  var p = findMember_(dev['Member ID']);
  if (!p) return fail;
  if (p.status !== 'Active') return { ok: false, code: 'AUTH', message: tr_('srv_inactive') };
  var seen = toDate_(dev['Last Seen']);
  if (!seen || Date.now() - seen.getTime() > 3600000) setCell_(TABS.DEVICES, dev._row, 'Last Seen', new Date());
  return { ok: true, person: p, deviceRow: dev._row };
}

function revokeTokens_(memberId) {
  var k = String(memberId).toUpperCase(), n = 0;
  readTable_(TABS.DEVICES).forEach(function (d) {
    if (String(d['Member ID']).toUpperCase() === k && d['Status'] === 'Active') {
      setCell_(TABS.DEVICES, d._row, 'Status', 'Revoked'); n++;
    }
  });
  return n;
}

// ---- credentials: send ONCE, one email per address ---------------------------------
function sendCredentials_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw trErr_('off_send_running');
  var sent = 0, failed = 0, left = 0, noEmail = 0;
  try {
    var sh = sheet_(TABS.MEMBERS), n = sh.getLastRow() - 1, w = TABS.MEMBERS.headers.length;
    if (n < 1) return { sent: 0, failed: 0, left: 0, noEmail: 0 };
    var C = function (h) { return col_(TABS.MEMBERS, h) - 1; };
    var data = sh.getRange(2, 1, n, w).getValues(), groups = {}, order = [], start = Date.now();
    var quota = MailApp.getRemainingDailyQuota();
    data.forEach(function (r, i) {
      if (!r[C('ID')] || r[C('Status')] !== 'Active' || r[C('Credentials Sent')]) return;
      var email = String(r[C('Email')]).trim().toLowerCase();
      if (!email) { noEmail++; return; }
      if (!groups[email]) { groups[email] = []; order.push(email); }
      groups[email].push(i);
    });
    order.forEach(function (email) {
      if (Date.now() - start > 270000 || sent >= quota) { left += groups[email].length; return; }
      var people = groups[email].map(function (i) {
        return { id: String(data[i][C('ID')]), name: data[i][C('Full Name')], pin: String(data[i][C('PIN')]), language: String(data[i][C('Language')] || '').trim() };
      });
      try {
        var em = credentialsEmail_(people);
        MailApp.sendEmail({ to: email, subject: em.subject, body: em.text, htmlBody: em.html });
        groups[email].forEach(function (i) { data[i][C('Credentials Sent')] = new Date(); });
        sent++;
      } catch (e) { failed += people.length; }
    });
    sh.getRange(2, col_(TABS.MEMBERS, 'Credentials Sent'), n, 1)
      .setValues(data.map(function (r) { return [r[C('Credentials Sent')]]; }));
  } finally { lock.releaseLock(); }
  return { sent: sent, failed: failed, left: left, noEmail: noEmail };
}

/** Login email in the language of the (first) member at that address. */
function credentialsEmail_(people) {
  var L = langOf_(people[0] && people[0].language), T = function (k, v) { return tr_(k, v, L); };
  var coop = getSetting_('Cooperative Name', 'Our Cooperative'), url = getSetting_('App URL', '');
  var many = people.length > 1;
  var subject = T('mail_login_subject', { coop: coop });
  var intro = T(many ? 'mail_login_intro_many' : 'mail_login_intro', { coop: coop });
  var text = T('mail_hello') + '\n\n' + intro + '\n\n';
  var cards = '';
  if (many) text += T('mail_shared_address', { n: people.length }) + '\n\n';
  people.forEach(function (p) {
    text += p.name + '\n  ' + T('mail_member_id') + ': ' + p.id + '\n  ' + T('mail_pin') + ': ' + p.pin + '\n\n';
    cards += '<table role="presentation" style="border:1px solid #d6e2d0;border-radius:8px;margin:12px 0;width:100%;max-width:420px">' +
      '<tr><td style="padding:12px 16px;font-family:Arial,sans-serif">' +
      '<div style="font-size:15px;color:#333">' + escHtml_(p.name) + '</div>' +
      '<div style="font-size:13px;color:#666;margin-top:8px">' + escHtml_(T('mail_member_id')) + '</div>' +
      '<div style="font-family:Consolas,monospace;font-size:20px;font-weight:bold">' + escHtml_(p.id) + '</div>' +
      '<div style="font-size:13px;color:#666;margin-top:8px">' + escHtml_(T('mail_pin')) + '</div>' +
      '<div style="font-family:Consolas,monospace;font-size:26px;font-weight:bold;letter-spacing:3px">' + escHtml_(p.pin) + '</div>' +
      '</td></tr></table>';
  });
  if (url) text += T('mail_open_app') + ': ' + url + '\n\n';
  text += T('mail_keep_private') + '\n';
  var html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#222">' +
    '<p>' + escHtml_(T('mail_hello')) + '</p><p>' + escHtml_(intro) + '</p>' +
    (many ? '<p>' + escHtml_(T('mail_shared_address', { n: people.length })) + '</p>' : '') + cards +
    (url ? '<p><a href="' + escHtml_(url) + '" style="display:inline-block;background:#2e7d32;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">' +
      escHtml_(T('mail_open_button')) + '</a></p>' : '') +
    '<p style="color:#666;font-size:13px">' + escHtml_(T('mail_keep_private')) + '</p></div>';
  return { subject: subject, text: text, html: html };
}

/** New PIN for one member (lost or leaked). Old PIN and all logged-in phones stop working. */
function resetPin_(id) {
  var p = findMember_(id);
  if (!p) throw trErr_('off_member_not_found', { id: id });
  var pin = generatePin_(), sh = sheet_(TABS.MEMBERS);
  sh.getRange(p.row, col_(TABS.MEMBERS, 'PIN')).setNumberFormat('@').setValue(pin);
  sh.getRange(p.row, col_(TABS.MEMBERS, 'Credentials Sent')).setValue('');
  revokeTokens_(p.id);
  return pin;
}
