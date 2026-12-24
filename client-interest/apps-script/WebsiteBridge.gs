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
//  Code.gs has no doPost(), so nothing clashes. If you ever add
//  another doPost() to this project, keep only one.
// ============================================================

var BRIDGE_LANGS = ['EN', 'DE', 'SW', 'FR', 'AR'];
var BRIDGE_COMM = ['email', 'phone', 'whatsapp', 'other'];
var BRIDGE_SOURCES = ['social', 'website', 'linkedin', 'whatsapp', 'referral', 'other'];

// The website page posts plain text JSON (a "simple" request, which Apps Script accepts from other sites):
//   { action: 'config' }                          -> { success: true, config: {...} }
//   { action: 'submit', sid: '...', data: {...} } -> { success: true, clientNumber: 'EFIC-...' } or { success: false, message: '...' }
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
