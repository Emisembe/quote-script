/**
 * EFIC BOOKING - Google Apps Script backend for the "Book an appointment" page.
 *
 * What it does
 *   - Keeps every booking in this Google Sheet (tab "Bookings").
 *   - Tells the Blogger page which times are still free (no double bookings).
 *   - Emails the client a confirmation with a booking number (B-JD-20261222-143005)
 *     and a calendar file, and emails you a notice.
 *   - Optionally puts the booking in your Google Calendar (with a Google Meet link).
 *
 * Set up (once): see booking/README.md. In short:
 *   1. Create a Google Sheet, Extensions > Apps Script, paste this file, Save.
 *   2. Reload the Sheet, menu EFIC Booking > Set up the sheet (allow access).
 *   3. Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 *   4. Paste the web app link into the Blogger page (BOOKING_URL).
 *
 * Everyday use
 *   - Change hours, services, closed days in the tabs Settings, Services, Closed days.
 *   - To cancel a booking, set its Status to "Cancelled": the time becomes free again.
 */

var TAB = { settings: 'Settings', services: 'Services', bookings: 'Bookings', closed: 'Closed days' };

var BOOKING_HEADERS = ['Booking no.', 'Booked at', 'Status', 'Service', 'Minutes', 'Date', 'Start', 'End',
  'Meeting', 'Name', 'Email', 'Phone', 'Company', 'Message', 'Meeting link', 'Calendar event id', 'Time zone'];
var COL = {}; BOOKING_HEADERS.forEach(function (h, i) { COL[h] = i; });

var STATUSES = ['Confirmed', 'Cancelled', 'Done', 'No-show'];

var DEFAULT_SETTINGS = [
  ['Business name', 'EFIC Consultancy Ltd', 'Shown in emails and on the calendar.'],
  ['Time zone', 'Africa/Nairobi', 'All times on the booking page use this zone. Examples: Africa/Nairobi, Europe/Berlin, Europe/London.'],
  ['Working days', 'Mon, Tue, Wed, Thu, Fri', 'Days you take appointments, separated by commas.'],
  ['Opening time', '09:00', 'First possible start time (24-hour clock, HH:MM).'],
  ['Closing time', '17:00', 'Appointments must end by this time.'],
  ['Break', '', 'Optional daily break, for example 13:00-14:00. Leave empty for none.'],
  ['Start times every (minutes)', '30', 'How often a start time is offered: 15, 30 or 60.'],
  ['Gap between appointments (minutes)', '0', 'Free time you want after each appointment.'],
  ['Earliest booking (days from today)', '1', '1 = from tomorrow, 0 = today is allowed.'],
  ['Minimum notice (hours)', '12', 'No booking can start sooner than this.'],
  ['Days ahead', '30', 'How far ahead people can book.'],
  ['Meeting formats', 'Phone call, Online (Google Meet), In person at our office', 'Choices the client picks from, separated by commas.'],
  ['Office address', 'Tubman St. 100475-00101, Kenya', 'Used for in-person meetings.'],
  ['Contact email', 'askeficc@gmail.com', 'Clients reply to this address.'],
  ['Notify email', '', 'Where booking notices go. Empty = the Google account that owns this script.'],
  ['Booking page link', '/p/booking.html', 'Full link to your booking page, used in emails, for example https://eficc.blogspot.com/p/booking.html'],
  ['Add to Google Calendar', 'Yes', 'Yes or No.'],
  ['Calendar ID', '', 'Empty = your main calendar.'],
  ['Check calendar for busy times', 'Yes', 'Yes = times with an event in your calendar are not offered.'],
  ['Create Google Meet link', 'Yes', 'For online meetings. Needs the Google Calendar service (see the guide).'],
  ['Max upcoming bookings per email', '3', 'Stops one person filling your calendar.']
];

var DEFAULT_SERVICES = [
  ['Free consultation', 30, 'A short first conversation about your project or needs.', 'Yes'],
  ['Project meeting', 60, 'A detailed meeting to plan or review a project with our team.', 'Yes']
];

var DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
var OWN_EVENT_TITLE = /\(B-[A-Z]+-\d{8}-\d{6}(-\d+)?\)$/;

// ---------------------------------------------------------------------------
// Web app
// ---------------------------------------------------------------------------

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'config') return json_(getConfig_());
    if (p.action === 'availability') return json_(getAvailability_(p.service));
    return HtmlService.createHtmlOutput('<p style="font-family:Arial">EFIC booking service is running. ' +
      'Paste this page\'s link into the booking page as BOOKING_URL.</p>').setTitle('EFIC booking service');
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, code: 'server', message: 'Booking is not available right now.' });
  }
}

function doPost(e) {
  var data = {};
  try { data = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { data = {}; }
  try {
    if (data.action === 'book') return json_(book_(data));
    return json_({ ok: false, code: 'invalid', message: 'Unknown request.' });
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, code: 'server', message: 'Something went wrong. Please try again or contact us.' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------------------
// Reading the Sheet
// ---------------------------------------------------------------------------

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Tab "' + name + '" is missing. Run EFIC Booking > Set up the sheet.');
  return sh;
}

function cellText_(v, fmt) {
  if (v instanceof Date) return Utilities.formatDate(v, ss_().getSpreadsheetTimeZone(), fmt || 'HH:mm');
  return String(v === null || v === undefined ? '' : v).trim();
}

function settings_() {
  var rows = sheet_(TAB.settings).getDataRange().getValues(), raw = {};
  for (var i = 1; i < rows.length; i++) {
    var k = String(rows[i][0] || '').trim().toLowerCase();
    if (k) raw[k] = rows[i][1];
  }
  function s(name) {
    var def = '';
    DEFAULT_SETTINGS.forEach(function (d) { if (d[0].toLowerCase() === name.toLowerCase()) def = d[1]; });
    var v = raw[name.toLowerCase()];
    v = (v === undefined || v === null || cellText_(v) === '') ? def : v;
    return cellText_(v);
  }
  function n(name, min, max) {
    var v = parseInt(s(name), 10);
    if (isNaN(v)) v = parseInt(s.def(name), 10);
    return Math.max(min, Math.min(max, v));
  }
  s.def = function (name) { var d = ''; DEFAULT_SETTINGS.forEach(function (x) { if (x[0] === name) d = x[1]; }); return d; };
  function yes(name) { return /^(y|yes|true|1|ja|on)$/i.test(s(name)); }
  function list(name) { return s(name).split(/\s*[,;\n]\s*/).filter(function (x) { return x; }); }

  var tz = s('Time zone');
  try { Utilities.formatDate(new Date(), tz, 'Z'); } catch (x) { tz = 'Africa/Nairobi'; }
  var days = {};
  list('Working days').forEach(function (d) { var i = DAY_NAMES.indexOf(d.slice(0, 3).toLowerCase()); if (i >= 0) days[i] = true; });
  var brk = s('Break').match(/(\d{1,2}[:.]\d{2})\s*[-\u2013]\s*(\d{1,2}[:.]\d{2})/);
  return {
    business: s('Business name'),
    tz: tz,
    days: days,
    open: hm_(s('Opening time'), 9 * 60),
    close: hm_(s('Closing time'), 17 * 60),
    breakFrom: brk ? hm_(brk[1], -1) : -1,
    breakTo: brk ? hm_(brk[2], -1) : -1,
    step: n('Start times every (minutes)', 5, 240),
    gap: n('Gap between appointments (minutes)', 0, 240),
    earliest: n('Earliest booking (days from today)', 0, 365),
    notice: n('Minimum notice (hours)', 0, 24 * 60),
    ahead: n('Days ahead', 1, 365),
    formats: list('Meeting formats'),
    address: s('Office address'),
    contact: s('Contact email'),
    notify: s('Notify email'),
    pageLink: s('Booking page link'),
    addToCalendar: yes('Add to Google Calendar'),
    calendarId: s('Calendar ID'),
    checkCalendar: yes('Check calendar for busy times'),
    meet: yes('Create Google Meet link'),
    maxPerEmail: n('Max upcoming bookings per email', 1, 100)
  };
}

function services_() {
  var rows = sheet_(TAB.services).getDataRange().getValues(), out = [];
  for (var i = 1; i < rows.length; i++) {
    var name = cellText_(rows[i][0]), mins = parseInt(rows[i][1], 10);
    var show = cellText_(rows[i][3]);
    if (!name || !(mins > 0) || /^(n|no|false|0|nein)$/i.test(show)) continue;
    out.push({ name: name, minutes: Math.min(mins, 600), description: cellText_(rows[i][2]) });
  }
  return out;
}

function closedDays_(cfg) {
  var sh = ss_().getSheetByName(TAB.closed), out = {};
  if (!sh) return out;
  var rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var v = rows[i][0], d = '';
    if (v instanceof Date) d = Utilities.formatDate(v, ss_().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
    else {
      var m = String(v || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/) || String(v || '').trim().match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/);
      if (m) d = m[1].length === 4 ? m[1] + '-' + pad_(m[2]) + '-' + pad_(m[3]) : m[3] + '-' + pad_(m[2]) + '-' + pad_(m[1]);
    }
    if (d) out[d] = true;
  }
  return out;
}

function bookingRows_() {
  var sh = sheet_(TAB.bookings), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, BOOKING_HEADERS.length).getValues();
}

// ---------------------------------------------------------------------------
// Time helpers (every booking time is a wall-clock time in the Settings time zone)
// ---------------------------------------------------------------------------

function pad_(n) { n = String(n); return n.length < 2 ? '0' + n : n; }

function hm_(text, fallback) {
  var m = String(text || '').match(/^(\d{1,2})[:.](\d{2})/);
  if (!m) return fallback;
  var v = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  return v >= 0 && v <= 24 * 60 ? v : fallback;
}

function hmText_(mins) { return pad_(Math.floor(mins / 60)) + ':' + pad_(mins % 60); }

function offsetMinutes_(ms, tz) {
  var z = Utilities.formatDate(new Date(ms), tz, 'Z'); // +0300
  var sign = z.charAt(0) === '-' ? -1 : 1;
  return sign * (parseInt(z.substr(1, 2), 10) * 60 + parseInt(z.substr(3, 2), 10));
}

/** Milliseconds since 1970 for a wall-clock date ("2026-12-23") and minute of day in zone tz. */
function instant_(dateStr, mins, tz) {
  var p = dateStr.split('-');
  var guess = Date.UTC(+p[0], +p[1] - 1, +p[2], 0, 0) + mins * 60000;
  var t = guess - offsetMinutes_(guess, tz) * 60000;
  var off2 = offsetMinutes_(t, tz);
  return guess - off2 * 60000;
}

function addDays_(dateStr, n) {
  var p = dateStr.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
  return d.getUTCFullYear() + '-' + pad_(d.getUTCMonth() + 1) + '-' + pad_(d.getUTCDate());
}

function weekday_(dateStr) { var p = dateStr.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }

function tzLabel_(tz) {
  var now = new Date(), name = Utilities.formatDate(now, tz, 'z'), off = offsetMinutes_(now.getTime(), tz);
  var gmt = 'GMT' + (off >= 0 ? '+' : '-') + Math.floor(Math.abs(off) / 60) + (Math.abs(off) % 60 ? ':' + pad_(Math.abs(off) % 60) : '');
  var city = tz.split('/').pop().replace(/_/g, ' ');
  return city + ' time (' + (/^[A-Z]{2,5}$/.test(name) ? name + ', ' : '') + gmt + ')';
}

// ---------------------------------------------------------------------------
// Availability
// ---------------------------------------------------------------------------

function getConfig_() {
  var cfg = settings_();
  return {
    ok: true,
    business: cfg.business,
    tz: cfg.tz,
    tzLabel: tzLabel_(cfg.tz),
    services: services_(),
    formats: cfg.formats,
    address: cfg.address,
    contact: cfg.contact,
    ahead: cfg.ahead
  };
}

function findService_(name) {
  var all = services_();
  for (var i = 0; i < all.length; i++) if (all[i].name === name) return all[i];
  return null;
}

/** Busy periods [from, to) in ms: confirmed bookings (plus the gap) and calendar events. */
function busy_(cfg, fromMs, toMs, rows) {
  var busy = [], ownEvents = {};
  rows = rows || bookingRows_();
  rows.forEach(function (r) {
    var id = cellText_(r[COL['Calendar event id']]);
    if (id) ownEvents[id] = true;
    if (/^cancel/i.test(cellText_(r[COL['Status']]))) return;
    var date = cellText_(r[COL['Date']], 'yyyy-MM-dd'), tz = cellText_(r[COL['Time zone']]) || cfg.tz;
    var s = hm_(cellText_(r[COL['Start']]), -1), e = hm_(cellText_(r[COL['End']]), -1);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || s < 0 || e <= s) return;
    var a = instant_(date, s, tz), b = instant_(date, e, tz) + cfg.gap * 60000;
    if (b > fromMs && a < toMs) busy.push([a, b]);
  });
  if (cfg.checkCalendar) {
    try {
      var cal = cfg.calendarId ? CalendarApp.getCalendarById(cfg.calendarId) : CalendarApp.getDefaultCalendar();
      if (cal) cal.getEvents(new Date(fromMs), new Date(toMs)).forEach(function (ev) {
        if (ev.isAllDayEvent()) return;
        // Events this script made are already counted from the Bookings tab (and a cancelled one must not block).
        if (ownEvents[ev.getId()] || OWN_EVENT_TITLE.test(ev.getTitle())) return;
        try { if (String(ev.getMyStatus()) === 'NO') return; } catch (x) {}
        busy.push([ev.getStartTime().getTime(), ev.getEndTime().getTime() + cfg.gap * 60000]);
      });
    } catch (err) { console.warn('Calendar not readable: ' + err); }
  }
  return busy;
}

function slotsFor_(cfg, dateStr, minutes, busy, closed, nowMs) {
  if (!cfg.days[weekday_(dateStr)] || closed[dateStr]) return [];
  var out = [], earliestMs = nowMs + cfg.notice * 3600000;
  for (var t = cfg.open; t + minutes <= cfg.close; t += cfg.step) {
    if (cfg.breakFrom >= 0 && t < cfg.breakTo && t + minutes > cfg.breakFrom) continue;
    var a = instant_(dateStr, t, cfg.tz), b = a + minutes * 60000;
    if (a < earliestMs) continue;
    var clash = false;
    for (var i = 0; i < busy.length && !clash; i++) clash = a < busy[i][1] && b > busy[i][0];
    if (!clash) out.push({ t: hmText_(t), at: a });
  }
  return out;
}

function dayRange_(cfg, nowMs) {
  var today = Utilities.formatDate(new Date(nowMs), cfg.tz, 'yyyy-MM-dd'), days = [];
  for (var i = cfg.earliest; i <= cfg.ahead; i++) days.push(addDays_(today, i));
  return days;
}

function getAvailability_(serviceName, noCache) {
  var svc = findService_(serviceName);
  if (!svc) return { ok: false, code: 'invalid', message: 'Please choose a service.' };
  var cache = CacheService.getScriptCache(), key = 'av:' + cacheVersion_() + ':' + serviceName;
  if (!noCache) { var hit = cache.get(key); if (hit) return JSON.parse(hit); }
  var cfg = settings_(), now = Date.now(), dates = dayRange_(cfg, now);
  var result = { ok: true, service: svc.name, minutes: svc.minutes, tz: cfg.tz, tzLabel: tzLabel_(cfg.tz), days: [] };
  if (dates.length) {
    var from = instant_(dates[0], 0, cfg.tz), to = instant_(addDays_(dates[dates.length - 1], 1), 0, cfg.tz);
    var busy = busy_(cfg, from, to), closed = closedDays_(cfg);
    dates.forEach(function (d) { result.days.push({ date: d, slots: slotsFor_(cfg, d, svc.minutes, busy, closed, now) }); });
  }
  try { cache.put(key, JSON.stringify(result), 60); } catch (x) {}
  return result;
}

function cacheVersion_() {
  var c = CacheService.getScriptCache(), v = c.get('av-version');
  if (!v) { v = newVersion_(); c.put('av-version', v, 21600); }
  return v;
}
function newVersion_() { return Date.now() + '-' + Math.floor(Math.random() * 1e9); }
function clearAvailabilityCache_() { CacheService.getScriptCache().put('av-version', newVersion_(), 21600); }

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

function clean_(v, max) { return String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max); }

/** Text that goes into a Sheet cell: never let it start like a formula. */
function cellSafe_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }

function initials_(name) {
  var words = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[^A-Z\s-]/g, ' ').split(/[\s-]+/).filter(function (w) { return w; });
  var ini = words.slice(0, 3).map(function (w) { return w.charAt(0); }).join('');
  return ini || 'WEB';
}

function book_(d) {
  // 1. Check the form
  if (clean_(d.website, 200)) return { ok: false, code: 'invalid', message: 'Your booking could not be sent.' }; // spam trap
  var v = {
    service: clean_(d.service, 120), date: clean_(d.date, 10), time: clean_(d.time, 5),
    format: clean_(d.format, 120), name: clean_(d.name, 100), email: clean_(d.email, 160).toLowerCase(),
    phone: clean_(d.phone, 40), company: clean_(d.company, 120), message: clean_(d.message, 2000)
  };
  var errors = {};
  if (v.name.length < 2) errors.name = 'Please enter your name.';
  if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(v.email)) errors.email = 'Please enter a valid email address.';
  if (v.phone && !/^[0-9+()\/.\s-]{6,40}$/.test(v.phone)) errors.phone = 'Please check the phone number.';
  if (d.consent !== true) errors.consent = 'Please agree so we can manage your appointment.';
  var cfg = settings_(), svc = findService_(v.service);
  if (!svc) errors.service = 'Please choose a service.';
  if (cfg.formats.length && cfg.formats.indexOf(v.format) < 0) errors.format = 'Please choose how we should meet.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) || !/^\d{2}:\d{2}$/.test(v.time)) errors.time = 'Please choose a date and time.';
  if (Object.keys(errors).length) return { ok: false, code: 'invalid', message: 'Please check the highlighted fields.', errors: errors };

  var start = hm_(v.time, -1), end = start + svc.minutes;
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (x) { return { ok: false, code: 'busy', message: 'Many people are booking right now. Please try again in a moment.' }; }
  var ref, row, startMs;
  try {
    // 2. Is the time still free? (checked again inside the lock, so two people can't take one time)
    var now = Date.now(), rows = bookingRows_();
    if (dayRange_(cfg, now).indexOf(v.date) < 0) return { ok: false, code: 'taken', message: 'That date can no longer be booked. Please choose another time.' };
    startMs = instant_(v.date, start, cfg.tz);
    var dayStart = instant_(v.date, 0, cfg.tz), dayEnd = instant_(addDays_(v.date, 1), 0, cfg.tz);
    var free = slotsFor_(cfg, v.date, svc.minutes, busy_(cfg, dayStart, dayEnd, rows), closedDays_(cfg), now)
      .some(function (s) { return s.t === v.time; });
    if (!free) return { ok: false, code: 'taken', message: 'Sorry, that time was just booked by someone else. Please choose another time.' };

    var upcoming = rows.filter(function (r) {
      return cellText_(r[COL['Email']]).toLowerCase() === v.email && /^confirm/i.test(cellText_(r[COL['Status']])) &&
        cellText_(r[COL['Date']], 'yyyy-MM-dd') >= Utilities.formatDate(new Date(now), cfg.tz, 'yyyy-MM-dd');
    }).length;
    if (upcoming >= cfg.maxPerEmail) return { ok: false, code: 'limit', message: 'You already have ' + upcoming + ' upcoming appointments with us. Please contact us to book more.' };

    // 3. Booking number: B-<initials>-<date>-<time booked, to the second>
    ref = 'B-' + initials_(v.name) + '-' + Utilities.formatDate(new Date(now), cfg.tz, 'yyyyMMdd-HHmmss');
    var refs = rows.map(function (r) { return cellText_(r[0]); }), base = ref, k = 2;
    while (refs.indexOf(ref) >= 0) ref = base + '-' + (k++);

    row = [ref, Utilities.formatDate(new Date(now), cfg.tz, 'yyyy-MM-dd HH:mm:ss'), 'Confirmed', svc.name, svc.minutes,
      v.date, v.time, hmText_(end), v.format, cellSafe_(v.name), v.email, cellSafe_(v.phone), cellSafe_(v.company),
      cellSafe_(v.message), '', '', cfg.tz];
    var sh = sheet_(TAB.bookings);
    sh.appendRow(row);
    SpreadsheetApp.flush();
    clearAvailabilityCache_();
  } finally {
    lock.releaseLock();
  }

  var b = { ref: ref, service: svc.name, minutes: svc.minutes, date: v.date, time: v.time, end: hmText_(end),
    format: v.format, name: v.name, email: v.email, phone: v.phone, company: v.company, message: v.message,
    startMs: startMs, endMs: startMs + svc.minutes * 60000, tz: cfg.tz, tzLabel: tzLabel_(cfg.tz), meetLink: '' };

  // 4. Calendar (a failure here never loses the booking)
  if (cfg.addToCalendar) {
    try {
      var ev = addToCalendar_(cfg, b);
      b.meetLink = ev.meetLink || '';
      updateBookingRow_(ref, { 'Meeting link': b.meetLink, 'Calendar event id': ev.id || '' });
    } catch (err) { console.warn('Calendar event not created: ' + err); }
  }

  // 5. Emails
  try { sendClientEmail_(cfg, b); } catch (err) { console.warn('Client email failed: ' + err); }
  try { sendOwnerEmail_(cfg, b); } catch (err) { console.warn('Owner email failed: ' + err); }

  return { ok: true, ref: ref, service: b.service, minutes: b.minutes, date: b.date, time: b.time, end: b.end,
    format: b.format, startMs: b.startMs, endMs: b.endMs, tz: b.tz, tzLabel: b.tzLabel, meetLink: b.meetLink,
    address: isInPerson_(b.format) ? cfg.address : '', business: cfg.business, contact: cfg.contact };
}

function updateBookingRow_(ref, fields) {
  var sh = sheet_(TAB.bookings), last = sh.getLastRow();
  if (last < 2) return;
  var refs = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = refs.length - 1; i >= 0; i--) {
    if (String(refs[i][0]) === ref) {
      Object.keys(fields).forEach(function (h) { sh.getRange(i + 2, COL[h] + 1).setValue(fields[h]); });
      return;
    }
  }
}

function isOnline_(format) { return /online|meet|video|zoom|teams/i.test(format || ''); }
function isInPerson_(format) { return /person|office|visit/i.test(format || ''); }

function addToCalendar_(cfg, b) {
  var calId = cfg.calendarId || 'primary';
  var title = b.service + ': ' + b.name + ' (' + b.ref + ')';
  var desc = ['Booking no.: ' + b.ref, 'Service: ' + b.service + ' (' + b.minutes + ' min)', 'Meeting: ' + b.format,
    'Name: ' + b.name, 'Email: ' + b.email, b.phone ? 'Phone: ' + b.phone : '', b.company ? 'Company: ' + b.company : '',
    b.message ? '\nMessage:\n' + b.message : ''].filter(function (x) { return x; }).join('\n');
  var location = isInPerson_(b.format) ? cfg.address : (/phone|call/i.test(b.format) ? (b.phone || 'Phone') : '');

  // Google Meet link: needs the advanced "Google Calendar API" service (Services + in the editor).
  if (cfg.meet && isOnline_(b.format) && typeof Calendar !== 'undefined' && Calendar.Events) {
    var res = Calendar.Events.insert({
      summary: title, description: desc, location: location,
      start: { dateTime: new Date(b.startMs).toISOString(), timeZone: cfg.tz },
      end: { dateTime: new Date(b.endMs).toISOString(), timeZone: cfg.tz },
      conferenceData: { createRequest: { requestId: b.ref, conferenceSolutionKey: { type: 'hangoutsMeet' } } }
    }, calId, { conferenceDataVersion: 1 });
    var link = res.hangoutLink || '';
    if (!link && res.conferenceData && res.conferenceData.entryPoints) {
      res.conferenceData.entryPoints.forEach(function (p) { if (!link && p.entryPointType === 'video') link = p.uri; });
    }
    return { id: res.iCalUID || res.id, meetLink: link }; // iCalUID is what CalendarApp's getId() returns
  }
  var cal = cfg.calendarId ? CalendarApp.getCalendarById(cfg.calendarId) : CalendarApp.getDefaultCalendar();
  var ev = cal.createEvent(title, new Date(b.startMs), new Date(b.endMs), { description: desc, location: location });
  return { id: ev.getId(), meetLink: '' };
}

// ---------------------------------------------------------------------------
// Emails (EFIC brand: navy band, gold rule; Gmail-safe tables and inline styles)
// ---------------------------------------------------------------------------

function esc_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function longDate_(dateStr) {
  var p = dateStr.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12));
  return Utilities.formatDate(d, 'UTC', 'EEEE, d MMMM yyyy');
}

function emailShell_(cfg, title, intro, rows, extraHtml) {
  var navy = '#14213D', gold = '#E7B165', grey = '#4A5568', off = '#F7F6F2', line = '#E8E5DC';
  var head = 'font-family:Montserrat,Arial,sans-serif;';
  var table = rows.map(function (r, i) {
    return '<tr><td style="' + head + 'font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:' + grey +
      ';padding:10px 14px;background:' + (i % 2 ? '#FFFFFF' : off) + ';width:34%;vertical-align:top">' + esc_(r[0]) +
      '</td><td style="font-family:Calibri,Arial,sans-serif;font-size:15px;color:' + navy + ';padding:10px 14px;background:' +
      (i % 2 ? '#FFFFFF' : off) + '">' + r[1] + '</td></tr>';
  }).join('');
  return '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#ECEAE4">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ECEAE4;padding:24px 12px"><tr><td align="center">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid ' + line + '">' +
    '<tr><td style="background:' + navy + ';border-bottom:3px solid ' + gold + ';padding:22px 26px">' +
    '<div style="' + head + 'font-size:22px;font-weight:800;letter-spacing:3px;color:#FFFFFF">EFIC</div>' +
    '<div style="' + head + 'font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:' + gold + '">' + esc_(cfg.business) + '</div></td></tr>' +
    '<tr><td style="padding:26px 26px 8px">' +
    '<div style="' + head + 'font-size:20px;font-weight:700;color:' + navy + ';margin:0 0 6px">' + esc_(title) + '</div>' +
    '<div style="width:48px;height:3px;background:' + gold + ';margin:0 0 16px"></div>' +
    '<div style="font-family:Calibri,Arial,sans-serif;font-size:15px;line-height:1.55;color:' + grey + '">' + intro + '</div></td></tr>' +
    '<tr><td style="padding:12px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ' + line + ';border-left:4px solid ' + gold + '">' + table + '</table></td></tr>' +
    (extraHtml ? '<tr><td style="padding:6px 26px 4px;font-family:Calibri,Arial,sans-serif;font-size:15px;line-height:1.55;color:' + grey + '">' + extraHtml + '</td></tr>' : '') +
    '<tr><td style="padding:18px 26px 24px;font-family:Calibri,Arial,sans-serif;font-size:13px;color:#718096;border-top:1px solid ' + line + '">' +
    esc_(cfg.business) + (cfg.contact ? ' &middot; <a href="mailto:' + esc_(cfg.contact) + '" style="color:' + navy + '">' + esc_(cfg.contact) + '</a>' : '') +
    '</td></tr></table></td></tr></table></body></html>';
}

function detailRows_(cfg, b, forOwner) {
  var rows = [
    ['Booking no.', '<strong style="font-family:Montserrat,Arial,sans-serif;letter-spacing:.5px">' + esc_(b.ref) + '</strong>'],
    ['Service', esc_(b.service) + ' (' + b.minutes + ' min)'],
    ['Date', esc_(longDate_(b.date))],
    ['Time', esc_(b.time) + ' &ndash; ' + esc_(b.end) + ' <span style="color:#718096">(' + esc_(b.tzLabel) + ')</span>'],
    ['Meeting', esc_(b.format)]
  ];
  if (b.meetLink) rows.push(['Meeting link', '<a href="' + esc_(b.meetLink) + '" style="color:#14213D">' + esc_(b.meetLink) + '</a>']);
  if (isInPerson_(b.format) && cfg.address) rows.push(['Address', esc_(cfg.address)]);
  if (forOwner) {
    rows.push(['Name', esc_(b.name)], ['Email', '<a href="mailto:' + esc_(b.email) + '" style="color:#14213D">' + esc_(b.email) + '</a>']);
    if (b.phone) rows.push(['Phone', esc_(b.phone)]);
    if (b.company) rows.push(['Company', esc_(b.company)]);
    if (b.message) rows.push(['Message', esc_(b.message).replace(/\n/g, '<br>')]);
  }
  return rows;
}

function icsFile_(cfg, b) {
  function stamp(ms) { return Utilities.formatDate(new Date(ms), 'UTC', "yyyyMMdd'T'HHmmss'Z'"); }
  function txt(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  var loc = b.meetLink || (isInPerson_(b.format) ? cfg.address : '');
  var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EFIC//Booking//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + b.ref + '@efic-booking', 'DTSTAMP:' + stamp(Date.now()), 'DTSTART:' + stamp(b.startMs), 'DTEND:' + stamp(b.endMs),
    'SUMMARY:' + txt(b.service + ' with ' + cfg.business),
    'DESCRIPTION:' + txt('Booking no.: ' + b.ref + '\nMeeting: ' + b.format + (b.meetLink ? '\nLink: ' + b.meetLink : '')),
    loc ? 'LOCATION:' + txt(loc) : '', 'END:VEVENT', 'END:VCALENDAR'].filter(function (x) { return x; }).join('\r\n');
  return Utilities.newBlob(ics, 'text/calendar', 'appointment-' + b.ref + '.ics');
}

function sendClientEmail_(cfg, b) {
  var how = isOnline_(b.format) ? (b.meetLink ? 'Join with the meeting link below at the time of your appointment.' : 'We will email you the meeting link before your appointment.')
    : /phone|call/i.test(b.format) ? 'We will call you' + (b.phone ? ' on ' + esc_(b.phone) : '') + ' at the time of your appointment.'
    : isInPerson_(b.format) ? 'We look forward to welcoming you at our office.' : '';
  var intro = 'Dear ' + esc_(b.name) + ',<br><br>Thank you for booking with ' + esc_(cfg.business) + '. Your appointment is confirmed. ' + how;
  var extra = 'Please quote your booking number <strong>' + esc_(b.ref) + '</strong> when you contact us. ' +
    'Need to change or cancel? Simply reply to this email.' +
    '<br><br>The attached calendar file adds the appointment to your calendar.';
  var html = emailShell_(cfg, 'Your appointment is confirmed', intro, detailRows_(cfg, b, false), extra);
  var plain = 'Dear ' + b.name + ',\n\nYour appointment with ' + cfg.business + ' is confirmed.\n\nBooking no.: ' + b.ref +
    '\nService: ' + b.service + ' (' + b.minutes + ' min)\nDate: ' + longDate_(b.date) + '\nTime: ' + b.time + ' - ' + b.end +
    ' (' + b.tzLabel + ')\nMeeting: ' + b.format + (b.meetLink ? '\nMeeting link: ' + b.meetLink : '') +
    '\n\nNeed to change or cancel? Simply reply to this email.\n\n' + cfg.business;
  var opts = { htmlBody: html, name: cfg.business, attachments: [icsFile_(cfg, b)] };
  var reply = cfg.contact || cfg.notify;
  if (reply) opts.replyTo = reply;
  MailApp.sendEmail(b.email, 'Appointment confirmed: ' + b.service + ' on ' + longDate_(b.date) + ' (' + b.ref + ')', plain, opts);
}

function sendOwnerEmail_(cfg, b) {
  var to = cfg.notify || Session.getEffectiveUser().getEmail();
  if (!to) return;
  var intro = 'A new appointment was booked on your website. It is saved in the Bookings tab' +
    (cfg.addToCalendar ? ' and in your Google Calendar' : '') + '. To cancel it, set its Status to Cancelled.';
  var html = emailShell_(cfg, 'New booking: ' + b.service, intro, detailRows_(cfg, b, true), '');
  var plain = 'New booking ' + b.ref + '\n' + b.service + ', ' + longDate_(b.date) + ' ' + b.time + '-' + b.end + ' (' + b.tzLabel + ')\n' +
    b.format + '\n' + b.name + ' <' + b.email + '>' + (b.phone ? '\n' + b.phone : '') + (b.company ? '\n' + b.company : '') +
    (b.message ? '\n\n' + b.message : '');
  MailApp.sendEmail(to, 'New booking ' + b.ref + ': ' + b.service + ', ' + longDate_(b.date) + ' ' + b.time, plain,
    { htmlBody: html, name: 'EFIC Booking', replyTo: b.email });
}

// ---------------------------------------------------------------------------
// Sheet menu and set-up
// ---------------------------------------------------------------------------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('EFIC Booking')
    .addItem('Set up the sheet', 'setup')
    .addItem('Send me a test email', 'sendTestEmail')
    .addItem('Check the settings', 'checkSettings')
    .addItem('Remove cancelled bookings from my calendar', 'removeCancelledFromCalendar')
    .addToUi();
}

function setup() {
  var ss = ss_();
  var st = ss.getSheetByName(TAB.settings) || ss.insertSheet(TAB.settings);
  if (st.getLastRow() < 2) {
    st.getRange(1, 1, 1, 3).setValues([['Setting', 'Value', 'What it means']]);
    st.getRange(2, 2, DEFAULT_SETTINGS.length, 1).setNumberFormat('@');
    st.getRange(2, 1, DEFAULT_SETTINGS.length, 3).setValues(DEFAULT_SETTINGS);
  } else {
    // Add settings that are new in this version, keep the owner's values.
    var have = st.getRange(1, 1, st.getLastRow(), 1).getValues().map(function (r) { return String(r[0]).trim().toLowerCase(); });
    DEFAULT_SETTINGS.forEach(function (d) {
      if (have.indexOf(d[0].toLowerCase()) < 0) { st.appendRow(d); st.getRange(st.getLastRow(), 2).setNumberFormat('@'); }
    });
  }
  styleHeader_(st, 3); st.setColumnWidth(1, 270); st.setColumnWidth(2, 320); st.setColumnWidth(3, 520);

  var sv = ss.getSheetByName(TAB.services) || ss.insertSheet(TAB.services);
  if (sv.getLastRow() < 2) {
    sv.getRange(1, 1, 1, 4).setValues([['Service', 'Minutes', 'Description (shown on the page)', 'Show (Yes/No)']]);
    sv.getRange(2, 1, DEFAULT_SERVICES.length, 4).setValues(DEFAULT_SERVICES);
  }
  styleHeader_(sv, 4); sv.setColumnWidth(1, 220); sv.setColumnWidth(3, 460);

  var cd = ss.getSheetByName(TAB.closed) || ss.insertSheet(TAB.closed);
  if (cd.getLastRow() < 1) {
    cd.getRange(1, 1, 1, 2).setValues([['Date (YYYY-MM-DD)', 'Reason (only for you)']]);
    cd.getRange(2, 1, 3, 2).setValues([['2026-12-25', 'Christmas Day (example: add or delete your own closed days)'],
      ['2026-12-26', 'Boxing Day'], ['2027-01-01', 'New Year\'s Day']]);
  }
  styleHeader_(cd, 2); cd.setColumnWidth(1, 200); cd.setColumnWidth(2, 320);

  var bk = ss.getSheetByName(TAB.bookings) || ss.insertSheet(TAB.bookings, 0);
  if (bk.getLastRow() < 1) bk.getRange(1, 1, 1, BOOKING_HEADERS.length).setValues([BOOKING_HEADERS]);
  styleHeader_(bk, BOOKING_HEADERS.length);
  bk.getRange(2, COL['Date'] + 1, Math.max(bk.getMaxRows() - 1, 1), 3).setNumberFormat('@');
  bk.getRange(2, COL['Status'] + 1, Math.max(bk.getMaxRows() - 1, 1), 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(true).build());
  [140, 150, 100, 170, 70, 100, 60, 60, 190, 170, 220, 130, 170, 320, 220, 120, 130].forEach(function (w, i) { bk.setColumnWidth(i + 1, w); });

  // Remove the empty tab a new Sheet starts with (Sheet1, Tabelle1, ...).
  ss.getSheets().forEach(function (sh) {
    var name = sh.getName();
    if ([TAB.settings, TAB.services, TAB.bookings, TAB.closed].indexOf(name) < 0 && sh.getLastRow() === 0 && ss.getSheets().length > 4) ss.deleteSheet(sh);
  });
  safeAlert_('EFIC Booking is set up.\n\nNext: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone), then paste the web app link into the Blogger page.');
}

function styleHeader_(sh, cols) {
  sh.getRange(1, 1, 1, cols).setBackground('#14213D').setFontColor('#FFFFFF').setFontWeight('bold').setFontFamily('Montserrat');
  sh.setFrozenRows(1);
}

function safeAlert_(msg) { try { SpreadsheetApp.getUi().alert(msg); } catch (x) { console.log(msg); } }

function sendTestEmail() {
  var cfg = settings_(), now = Date.now();
  var b = { ref: 'B-TEST-' + Utilities.formatDate(new Date(now), cfg.tz, 'yyyyMMdd-HHmmss'), service: 'Free consultation', minutes: 30,
    date: Utilities.formatDate(new Date(now + 86400000), cfg.tz, 'yyyy-MM-dd'), time: '10:00', end: '10:30',
    format: cfg.formats[0] || 'Phone call', name: 'Test Client', email: Session.getEffectiveUser().getEmail(), phone: '+254 700 000000',
    company: 'Test Company', message: 'This is a test booking email.', tz: cfg.tz, tzLabel: tzLabel_(cfg.tz), meetLink: '' };
  b.startMs = instant_(b.date, 600, cfg.tz); b.endMs = b.startMs + 1800000;
  sendClientEmail_(cfg, b);
  sendOwnerEmail_(cfg, b);
  safeAlert_('Two test emails were sent to ' + b.email + ': the client confirmation and your booking notice.');
}

function checkSettings() {
  var cfg = settings_(), svcs = services_(), notes = [];
  notes.push('Time zone: ' + tzLabel_(cfg.tz));
  notes.push('Working days: ' + Object.keys(cfg.days).map(function (i) { return DAY_NAMES[i]; }).join(', '));
  notes.push('Hours: ' + hmText_(cfg.open) + ' to ' + hmText_(cfg.close) + (cfg.breakFrom >= 0 ? ', break ' + hmText_(cfg.breakFrom) + '-' + hmText_(cfg.breakTo) : ''));
  notes.push('Services shown: ' + (svcs.map(function (s) { return s.name + ' (' + s.minutes + ' min)'; }).join(', ') || 'NONE - add one in the Services tab'));
  if (cfg.meet) notes.push(typeof Calendar !== 'undefined' ? 'Google Meet links: ready' : 'Google Meet links: turn on the Google Calendar API service (see the guide)');
  if (svcs.length) {
    var av = getAvailability_(svcs[0].name, true), free = av.days.filter(function (d) { return d.slots.length; });
    notes.push('Free days for "' + svcs[0].name + '" in the next ' + cfg.ahead + ' days: ' + free.length +
      (free.length ? ' (first: ' + free[0].date + ' ' + free[0].slots[0].t + ')' : ''));
  }
  safeAlert_(notes.join('\n'));
}

/** Deletes the calendar events of bookings whose Status is Cancelled (menu item). */
function removeCancelledFromCalendar() {
  var cfg = settings_(), sh = sheet_(TAB.bookings), rows = bookingRows_(), removed = 0;
  var cal = cfg.calendarId ? CalendarApp.getCalendarById(cfg.calendarId) : CalendarApp.getDefaultCalendar();
  rows.forEach(function (r, i) {
    var id = cellText_(r[COL['Calendar event id']]);
    if (!id || !/^cancel/i.test(cellText_(r[COL['Status']]))) return;
    try {
      var ev = cal.getEventById(id);
      if (ev) { ev.deleteEvent(); removed++; }
      sh.getRange(i + 2, COL['Calendar event id'] + 1).setValue('');
    } catch (err) { console.warn('Could not remove ' + id + ': ' + err); }
  });
  safeAlert_(removed + ' cancelled booking(s) removed from your calendar.');
}
