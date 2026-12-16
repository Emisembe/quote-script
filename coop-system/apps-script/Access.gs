// ===== ACCESS: IDs, PINs, email codes, receipts =====
// Based on the ID + PIN pattern used in earlier projects, with one change for a
// money system: PINs are stored only as a salted SHA-256 hash, so they can be
// reset but never resent or read from the Sheet.

var ACCESS = {
  PIN_LENGTH: 6,
  MAX_FAILS: 5,            // per ID, then locked for LOCK_SECONDS
  MAX_FAILS_GLOBAL: 50,    // all IDs together
  LOCK_SECONDS: 600,
  CODE_SECONDS: 600,       // email codes are valid for 10 minutes
  MAX_CODES_PER_EMAIL: 3,  // per 10 minutes
  MAX_CODE_TRIES: 5
};
var EMAIL_RX = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

// ---- generation -------------------------------------------------------------
function randomDigits_(n) {
  var d = '';
  while (d.length < n + 4) d += Utilities.getUuid().replace(/\D/g, '');
  return d.replace(/^0+/, '').slice(0, n);   // never starts with 0
}
function generatePin_() { return randomDigits_(ACCESS.PIN_LENGTH); }

// PREFIX-yyyyMMdd-HHmmss, with -2, -3 if several are created in the same second.
function nextId_(prefix, existingIds) {
  var upper = (existingIds || []).map(function (x) { return String(x).toUpperCase(); });
  var base = prefix + '-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');
  var id = base, n = 1;
  while (upper.indexOf(id.toUpperCase()) !== -1) { n++; id = base + '-' + n; }
  return id;
}

// User text must never become a formula, and is trimmed to a sane length.
function plainText_(v, max) {
  var s = (v === null || v === undefined ? '' : v).toString().replace(/^[\s=+\-@]+/, '').replace(/\s+/g, ' ').trim();
  return max ? s.slice(0, max) : s;
}

// ---- hashing ------------------------------------------------------------------
function secret_(name) {
  var props = PropertiesService.getScriptProperties(), s = props.getProperty(name);
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty(name, s); }
  return s;
}
function toHex_(bytes) {
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}
function hashPin_(id, pin) {
  var raw = secret_('PIN_SALT') + '|' + String(id).toUpperCase() + '|' + String(pin);
  return toHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8));
}

// ---- login check (call on EVERY protected action, no server session) -----------
// kind: 'm' for members, 's' for staff. find(id) returns {pinHash, status, ...} or null.
function verifyLogin_(kind, id, pin, find) {
  id = (id || '').toString().trim().toUpperCase(); pin = (pin || '').toString().trim();
  if (!id || !pin) return { ok: false, message: 'Enter both your ID and PIN.' };
  var c = CacheService.getScriptCache(), key = 'fail_' + kind + '_' + id, all = 'fail_' + kind + '__all';
  if (parseInt(c.get(key) || '0', 10) >= ACCESS.MAX_FAILS || parseInt(c.get(all) || '0', 10) >= ACCESS.MAX_FAILS_GLOBAL)
    return { ok: false, message: 'Too many failed attempts. Try again in ' + Math.round(ACCESS.LOCK_SECONDS / 60) + ' minutes.' };
  var p = find(id);
  if (!p || !p.pinHash || p.pinHash !== hashPin_(id, pin)) {
    c.put(key, String(parseInt(c.get(key) || '0', 10) + 1), ACCESS.LOCK_SECONDS);
    c.put(all, String(parseInt(c.get(all) || '0', 10) + 1), ACCESS.LOCK_SECONDS);
    return { ok: false, message: 'ID or PIN is incorrect.' };   // never say which one
  }
  if (p.status !== 'Active') return { ok: false, message: 'Your access is not active. Please contact the office.' };
  c.remove(key);
  return { ok: true, person: p };
}

// ---- one-time email codes (proof that the signer controls the email) ------------
function sendEmailCode_(email, purpose, coopName) {
  email = (email || '').toString().trim().toLowerCase();
  if (!EMAIL_RX.test(email)) return { ok: false, message: 'Please enter a valid email address.' };
  var c = CacheService.getScriptCache(), countKey = 'codes_' + purpose + '_' + email;
  var count = parseInt(c.get(countKey) || '0', 10);
  if (count >= ACCESS.MAX_CODES_PER_EMAIL) return { ok: false, message: 'Too many codes requested. Please wait 10 minutes.' };
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, message: 'The system cannot send email right now. Please try again tomorrow.' };
  var code = randomDigits_(6);
  c.put('code_' + purpose + '_' + email, hashPin_(email, code), ACCESS.CODE_SECONDS);
  c.put('codetries_' + purpose + '_' + email, '0', ACCESS.CODE_SECONDS);
  c.put(countKey, String(count + 1), ACCESS.CODE_SECONDS);
  MailApp.sendEmail({
    to: email,
    subject: coopName + ': your confirmation code',
    body: 'Your confirmation code is ' + code + '.\n\nIt is valid for 10 minutes. If you did not ask for it, you can ignore this email.',
    htmlBody: emailShell_(coopName, 'Your confirmation code',
      '<p style="margin:0 0 16px">Enter this code in the application to confirm your email address.</p>' +
      '<p style="font:700 30px/1.2 Consolas,Menlo,monospace;letter-spacing:6px;margin:0 0 16px">' + code + '</p>' +
      '<p style="margin:0;color:#555">It is valid for 10 minutes. If you did not ask for it, you can ignore this email.</p>')
  });
  return { ok: true, message: 'We sent a 6-digit code to ' + email + '.' };
}

function checkEmailCode_(email, purpose, code) {
  email = (email || '').toString().trim().toLowerCase(); code = (code || '').toString().trim();
  var c = CacheService.getScriptCache(), key = 'code_' + purpose + '_' + email, triesKey = 'codetries_' + purpose + '_' + email;
  var saved = c.get(key);
  if (!saved) return false;
  var tries = parseInt(c.get(triesKey) || '0', 10) + 1;
  if (tries > ACCESS.MAX_CODE_TRIES) { c.remove(key); return false; }
  c.put(triesKey, String(tries), ACCESS.CODE_SECONDS);
  if (saved !== hashPin_(email, code)) return false;
  c.remove(key);   // a code works once
  return true;
}

// ---- receipts -------------------------------------------------------------------
// XXXX-XXXX from an HMAC with a secret, so nobody can compute receipts.
function receipt_(id, contextId, ts) {
  var d = Utilities.computeHmacSha256Signature(String(id).toUpperCase() + '|' + String(contextId).toUpperCase() + '|' +
    new Date(ts).getTime(), secret_('RECEIPT_SECRET'));
  var hex = toHex_(d.slice(0, 4)).toUpperCase();
  return hex.slice(0, 4) + '-' + hex.slice(4, 8);
}

// ---- shared email layout (tables and inline styles, safe in Gmail) ---------------
function htmlEscape_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
    .replace(/[\u0080-￿]/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; });
}
function emailShell_(coopName, title, inner) {
  var color = (typeof getSettings_ === 'function' && getSettings_().BRAND_COLOR) || '#0F766E';
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 0">' +
    '<tr><td align="center"><table role="presentation" width="560" cellpadding="0" cellspacing="0" ' +
    'style="max-width:560px;width:100%;background:#ffffff;border-radius:8px;font:15px/1.5 Arial,Helvetica,sans-serif;color:#111827">' +
    '<tr><td style="background:' + color + ';color:#ffffff;padding:18px 24px;border-radius:8px 8px 0 0;font-weight:700;font-size:17px">' +
    htmlEscape_(coopName) + '</td></tr>' +
    '<tr><td style="padding:24px"><h1 style="font-size:20px;margin:0 0 16px">' + htmlEscape_(title) + '</h1>' + inner + '</td></tr>' +
    '<tr><td style="padding:16px 24px;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px">' +
    'Keep your PIN private. ' + htmlEscape_(coopName) + ' will never ask you for it by phone, WhatsApp or email.</td></tr>' +
    '</table></td></tr></table>';
}
