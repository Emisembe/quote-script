// ============================================================
//  EFIC CLIENT INTEREST FORM - WEBSITE BRIDGE
//  Lets the Client Interest Form page on eficc.blogspot.com send
//  its answers to this script.
//
//  HOW TO ADD IT (Code.gs stays exactly as it is):
//    1. In the Apps Script editor click + next to "Files" > Script.
//    2. Name it WebsiteBridge and paste this whole file.
//    3. Save, then Deploy > Manage deployments > pencil (Edit) >
//       Version: New version > Deploy. The web app link stays the same.
//
//  WHAT IT DOES: the website page cannot use google.script.run (that
//  only works on pages Apps Script serves itself), so it posts the
//  answers here instead. doPost() checks and cleans them, then hands
//  them to the SAME submitForm() in Code.gs that your existing form
//  uses. Same Submissions row, same client number, same emails, same
//  dashboard refresh. Your existing form link keeps working too.
//
//  NEWSLETTER: the "Stay informed" box on every page of the website
//  posts { action: 'subscribe' } here. The person goes on the Contacts
//  tab in the group "Newsletter" with "OK to Email" = Yes, so EFIC
//  Outreach → Send Batch Email reaches them (tick the Newsletter group).
//
//  Code.gs has no doPost(), so nothing clashes. If you ever add
//  another doPost() to this project, keep only one.
// ============================================================

var BRIDGE_LANGS = ['EN', 'DE', 'SW', 'FR', 'AR'];
var BRIDGE_COMM = ['email', 'phone', 'whatsapp', 'other'];
var BRIDGE_SOURCES = ['social', 'website', 'linkedin', 'whatsapp', 'referral', 'other'];

// The website page posts plain text JSON (a "simple" request, which Apps Script accepts from other sites):
//   { action: 'config' }                          -> { success: true, config: {...} }
//   { action: 'submit', sid: '...', data: {...} } -> { success: true, clientNumber: 'EFIC-...' } or { success: false, message: '...' }
//   { action: 'subscribe', email: '...', consent: true, lang: 'EN' } -> { success: true } or { success: false, message: '...' }
function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return bridgeJson_({ success: false, message: 'Bad request.' });
  }
  if (!req || typeof req !== 'object') return bridgeJson_({ success: false, message: 'Bad request.' });
  if (req.action === 'config') return bridgeJson_({ success: true, config: getPublicConfig() });
  if (req.action === 'submit') return bridgeJson_(bridgeSubmit_(req));
  if (req.action === 'subscribe') return bridgeJson_(bridgeSubscribe_(req));
  return bridgeJson_({ success: false, message: 'Unknown request.' });
}

function bridgeSubmit_(req) {
  // Hidden "website" field on the page: people never see it, simple bots fill it in. Pretend all is well, save nothing.
  if (req.hp) return { success: true, clientNumber: 'RECEIVED' };

  // The same submission sent twice (a double tap, or a retry after a lost connection) gets the same
  // client number back instead of a second row.
  var sid = /^[A-Za-z0-9]{8,40}$/.test(String(req.sid || '')) ? String(req.sid) : '';
  var cache = CacheService.getScriptCache();
  if (sid) {
    var seen = cache.get('cif-sid-' + sid);
    if (seen) return { success: true, clientNumber: seen };
  }

  var d = req.data && typeof req.data === 'object' ? req.data : {};
  var data = {
    fullName:      bridgeText_(d.fullName, 100),
    email:         bridgeText_(d.email, 160),
    phone:         bridgeText_(d.phone, 40),
    company:       bridgeText_(d.company, 120),
    country:       bridgeText_(d.country, 80),
    region:        bridgeText_(d.region, 80),
    city:          bridgeText_(d.city, 80),
    services:      (Array.isArray(d.services) ? d.services : []).slice(0, 15)
                     .map(function (s) { return bridgeText_(s, 300); })
                     .filter(function (s) { return s; }),
    needs:         bridgeText_(d.needs, 3000),
    communication: BRIDGE_COMM.indexOf(d.communication) >= 0 ? d.communication : '',
    followUpDate:  /^\d{4}-\d{2}-\d{2}$/.test(String(d.followUpDate || '')) ? String(d.followUpDate) : '',
    source:        BRIDGE_SOURCES.indexOf(d.source) >= 0 ? d.source : '',
    comments:      bridgeText_(d.comments, 3000),
    language:      BRIDGE_LANGS.indexOf(d.language) >= 0 ? d.language : 'EN',
    consent:       d.consent === true
  };

  // The page checks all of this already; checked again here because anyone can post to a web app link.
  if (data.fullName.length < 2) return { success: false, message: 'Please enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return { success: false, message: 'Please enter a valid email address.' };
  if (!data.country || !data.city) return { success: false, message: 'Please enter your country and city.' };
  if (!data.services.length) return { success: false, message: 'Please select at least one service.' };
  if (!data.communication) return { success: false, message: 'Please select a communication method.' };
  if (!data.consent) return { success: false, message: 'Please accept the data protection notice.' };

  var result = submitForm(data); // Code.gs: saves the row, sends the emails, refreshes the dashboard
  if (result && result.success && sid) cache.put('cif-sid-' + sid, String(result.clientNumber), 21600);
  return result || { success: false, message: 'Something went wrong. Please try again.' };
}

// ── NEWSLETTER SIGN-UP (the "Stay informed" box on the website) ──
var BRIDGE_NEWS_GROUP = 'Newsletter';

function bridgeSubscribe_(req) {
  if (req.hp) return { success: true };   // hidden field filled in: a bot. Pretend all is well, save nothing.
  // Checked exactly as typed (only outer spaces removed), so nothing odd can be cleaned into a valid-looking address.
  var email = String(req.email === undefined || req.email === null ? '' : req.email).trim().toLowerCase();
  if (email.length > 160 || /[\u0000-\u001F\u007F]/.test(email) || /^[=+\-@]/.test(email) || !/^[^\s@<>"'(),;:\\\[\]]+@[^\s@<>"'(),;:\\\[\]]+\.[a-z]{2,}$/i.test(email)) {
    return { success: false, message: 'Please enter a valid email address.' };
  }
  if (req.consent !== true) return { success: false, message: 'Please tick the box to agree to receive our emails.' };
  var lang = BRIDGE_LANGS.indexOf(String(req.lang || '').toUpperCase()) >= 0 ? String(req.lang).toUpperCase() : 'EN';

  // Bots that hammer the box: the same address once every 10 minutes, and at most 60 sign-ups an hour.
  var cache = CacheService.getScriptCache();
  if (cache.get('news-' + email)) return { success: true };
  var hour = 'news-hour-' + Math.floor(Date.now() / 3600000);
  var count = Number(cache.get(hour) || 0);
  if (count >= 60) return { success: false, message: 'Too many sign-ups right now. Please try again in an hour.' };

  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { success: false, message: 'Busy right now. Please try again in a minute.' }; }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var con = ss.getSheetByName(OUT_TAB_CONTACTS);
    if (!con) {   // EFIC Outreach not set up yet: make the Contacts tab now
      outEnsureTab_(ss, OUT_TAB_CONTACTS, OUT_CONTACT_HDRS, [110, 140, 170, 220, 140, 160, 110, 110, 140, 130, 260, 170, 140, 90, 110]);
      con = ss.getSheetByName(OUT_TAB_CONTACTS);
    }
    var tz = (typeof outTz_ === 'function') ? outTz_() : Session.getScriptTimeZone();
    var when = Utilities.formatDate(new Date(), tz, 'dd MMM yyyy HH:mm');
    var note = 'Signed up for the newsletter on the website on ' + when + ' and agreed to receive emails.';
    var last = con.getLastRow();
    var rows = last >= 2 ? con.getRange(2, 1, last - 1, OUT_CONTACT_HDRS.length).getValues() : [];
    var at = -1;
    for (var i = 0; i < rows.length; i++) { if (String(rows[i][3]).trim().toLowerCase() === email) { at = i; break; } }
    if (at >= 0) {
      // Already a contact: they now agree to emails. Group and notes are kept, the sign-up is added to the notes.
      var r = rows[at];
      var group = String(r[8] || '').trim();
      var notes = String(r[10] || '').trim();
      con.getRange(at + 2, 9, 1, 3).setValues([[group || BRIDGE_NEWS_GROUP, 'Yes', (notes ? notes + '\n' : '') + note]]);
    } else {
      var maxId = 0;
      rows.forEach(function (x) { var m = String(x[0]).match(/^CON-(\d+)$/); if (m) maxId = Math.max(maxId, +m[1]); });
      var row = OUT_CONTACT_HDRS.map(function () { return ''; });
      row[0] = 'CON-' + ('000' + (maxId + 1)).slice(-4);
      row[1] = new Date();
      row[3] = email;
      row[8] = BRIDGE_NEWS_GROUP;
      row[9] = 'Yes';
      row[10] = note;
      row[14] = lang;
      con.getRange(last + 1, 1, 1, row.length).setValues([row]);
    }
  } finally {
    lock.releaseLock();
  }
  cache.put('news-' + email, '1', 600);
  cache.put(hour, String(count + 1), 3700);
  return { success: true };
}

// Plain text only: no HTML tags (the answers go into HTML emails), no control characters,
// no leading "=" (so an answer can never become a Sheet formula), and a length limit.
function bridgeText_(v, max) {
  var s = String(v === undefined || v === null ? '' : v);
  s = s.replace(/[<>]/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  s = s.replace(/^[=\s]+/, '');
  return s.slice(0, max);
}

function bridgeJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
