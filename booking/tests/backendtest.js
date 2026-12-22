// Run: node booking/tests/backendtest.js
// Tests booking/apps-script/Code.gs in the Apps Script stand-in (gas-sim.js): settings, free times,
// no double bookings, cancellations, the calendar, Meet links, emails, the checks on the form.
const G = require('./gas-sim');
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);
const NOW = '2026-12-21T10:00:00+03:00'; // Monday 10:00 in Nairobi
function fresh(o) { const s = G.create(Object.assign({now: NOW}, o || {})); s.run('setup'); return s; }
const base = {action: 'book', service: 'Free consultation', date: '2026-12-22', time: '10:00', format: 'Phone call',
  name: 'Jane Doe', email: 'jane@example.com', phone: '+254 700 111222', company: 'Acme Ltd', message: 'Hello', consent: true};
const book = (s, o) => s.post(Object.assign({}, base, o || {}));
const day = (av, d) => (av.days.find(x => x.date === d) || {slots: []}).slots.map(x => x.t);
const avail = (s, svc) => s.get({action: 'availability', service: svc || 'Free consultation'});

// 1. Set-up
{
  const s = fresh();
  ok(JSON.stringify(s.sheets.map(x => x.name)) === JSON.stringify(['Bookings', 'Settings', 'Services', 'Closed days']), 'set-up makes the four tabs and removes the empty Sheet1');
  ok(s.rows('Settings').length === 22, 'Settings tab has a header and 21 settings (' + s.rows('Settings').length + ')');
  ok(s.rows('Bookings')[0][0] === 'Booking no.' && s.rows('Bookings')[0].length === 17, 'Bookings tab has its 17 column headers');
  s.setSetting('Days ahead', '45'); s.run('setup');
  ok(s.rows('Settings').length === 22 && s.rows('Settings').find(r => r[0] === 'Days ahead')[1] === '45', 'running set-up again keeps your settings');
  const html = s.ctx.doGet({parameter: {}});
  ok(/booking service is running/.test(html.html), 'opening the web app link shows "booking service is running"');
}

// 2. Config and free times
{
  const s = fresh(), c = s.get({action: 'config'});
  ok(c.ok && c.services.length === 2 && c.services[0].name === 'Free consultation' && c.services[1].minutes === 60, 'config lists the two services');
  ok(c.tzLabel === 'Nairobi time (EAT, GMT+3)', 'time zone label: ' + c.tzLabel);
  ok(c.formats.length === 3 && c.contact === 'askeficc@gmail.com', 'config has the three meeting formats and the contact email');
  const av = avail(s);
  ok(av.days.length === 30 && av.days[0].date === '2026-12-22', 'bookable from tomorrow for 30 days (' + av.days[0].date + ' .. ' + av.days[29].date + ')');
  ok(day(av, '2026-12-22').length === 16 && day(av, '2026-12-22')[0] === '09:00' && day(av, '2026-12-22')[15] === '16:30', '30-minute service: 16 start times 09:00..16:30');
  ok(day(av, '2026-12-26').length === 0 && day(av, '2026-12-27').length === 0, 'no times on Saturday and Sunday');
  const slot = av.days[0].slots[0];
  ok(new Date(slot.at).toISOString() === '2026-12-22T06:00:00.000Z', '09:00 Nairobi is 06:00 UTC (' + new Date(slot.at).toISOString() + ')');
  const av60 = avail(s, 'Project meeting');
  ok(day(av60, '2026-12-22').length === 15 && day(av60, '2026-12-22').slice(-1)[0] === '16:00', '60-minute service: last start 16:00 so it ends by 17:00');
  ok(s.get({action: 'availability', service: 'Nope'}).ok === false, 'unknown service is refused');
}

// 3. Settings change what is offered
{
  const s = fresh();
  s.setSetting('Break', '13:00-14:00');
  ok(!day(avail(s), '2026-12-22').some(t => t === '13:00' || t === '13:30') && day(avail(s), '2026-12-22').includes('14:00'), 'break 13:00-14:00 removes 13:00 and 13:30');
  ok(!day(avail(s, 'Project meeting'), '2026-12-22').includes('12:30'), 'a 60-minute meeting cannot run into the break (no 12:30)');
  s.setSetting('Break', ''); s.setSetting('Working days', 'Mon, Wed, Sat');
  const av = avail(s);
  ok(day(av, '2026-12-22').length === 0 && day(av, '2026-12-23').length > 0 && day(av, '2027-01-02').length > 0, 'working days Mon, Wed, Sat are followed');
  s.setSetting('Working days', 'Mon, Tue, Wed, Thu, Fri'); s.setSetting('Opening time', '08:30'); s.setSetting('Closing time', '12:00'); s.setSetting('Start times every (minutes)', '60');
  ok(JSON.stringify(day(avail(s), '2026-12-22')) === JSON.stringify(['08:30', '09:30', '10:30', '11:30']), 'opening 08:30, closing 12:00, every 60 min: ' + day(avail(s), '2026-12-22').join(' '));
  // Values Sheets turned into times (someone typed 09:00 into a plain cell)
  const tm = new s.FakeDate('1899-12-30T09:00:00+01:00'); // Sheets' time-only value in a Europe/Berlin sheet
  s.setSetting('Opening time', tm); s.setSetting('Closing time', '10:00'); s.setSetting('Start times every (minutes)', 30);
  ok(JSON.stringify(day(avail(s), '2026-12-22')) === JSON.stringify(['09:00', '09:30']), 'a time Sheets stored as a date still reads as 09:00 (' + day(avail(s), '2026-12-22').join(' ') + ')');
  s.setSetting('Opening time', '09:00'); s.setSetting('Closing time', '17:00');
  s.setSetting('Earliest booking (days from today)', '0'); s.setSetting('Minimum notice (hours)', '2');
  const today = day(avail(s), '2026-12-21');
  ok(today[0] === '12:00', 'today allowed with 2 hours notice: first time 12:00 (now 10:00)');
  s.setSetting('Days ahead', '7');
  ok(avail(s).days.length === 8, 'days ahead 7 with today allowed: 8 days');
  s.setSetting('Time zone', 'Not/AZone');
  ok(avail(s).tz === 'Africa/Nairobi', 'a mistyped time zone falls back to Nairobi');
}

// 4. Closed days
{
  const s = fresh();
  const cd = s.sheet('Closed days');
  cd.appendRow(['2026-12-24', 'Christmas Eve']);
  cd.appendRow([new s.FakeDate('2026-12-31T00:00:00+01:00'), 'New Year\'s Eve']); // a real date cell (Berlin sheet)
  cd.appendRow(['04.01.2027', 'German format']);
  const av = avail(s);
  ok(day(av, '2026-12-25').length === 0 && day(av, '2026-12-24').length === 0 && day(av, '2026-12-31').length === 0 && day(av, '2027-01-04').length === 0 && day(av, '2026-12-23').length === 16, 'closed days (text, date cell, DD.MM.YYYY) have no times (plus the example Christmas Day)');
}

// 5. Booking, number, row, emails, calendar
{
  const s = fresh(), r = book(s);
  ok(r.ok && r.ref === 'B-JD-20261221-100000', 'booking number B-<initials>-<date>-<time>: ' + r.ref);
  ok(r.end === '10:30' && new Date(r.startMs).toISOString() === '2026-12-22T07:00:00.000Z', 'result has end time and the right instant');
  const row = s.rows('Bookings')[1];
  ok(row[0] === r.ref && row[2] === 'Confirmed' && row[5] === '2026-12-22' && row[6] === '10:00' && row[7] === '10:30' && row[10] === 'jane@example.com' && row[16] === 'Africa/Nairobi', 'row saved in Bookings');
  ok(s.mails.length === 2, 'two emails sent (client and owner)');
  const cm = s.mails[0], om = s.mails[1];
  ok(cm.to === 'jane@example.com' && /Appointment confirmed/.test(cm.subject) && cm.opts.replyTo === 'askeficc@gmail.com', 'client email: to the client, reply-to the contact email');
  ok(/B-JD-20261221-100000/.test(cm.opts.htmlBody) && /Tuesday, 22 December 2026/.test(cm.opts.htmlBody) && /10:00 &ndash; 10:30/.test(cm.opts.htmlBody), 'client email shows number, date and time');
  ok(/#14213D/.test(cm.opts.htmlBody) && /#E7B165/.test(cm.opts.htmlBody) && !/#E74C3C/i.test(cm.opts.htmlBody), 'client email is in EFIC navy and gold');
  ok(/We will call you on \+254 700 111222/.test(cm.opts.htmlBody), 'phone booking: "We will call you on ..."');
  const ics = cm.opts.attachments && cm.opts.attachments[0];
  ok(ics && ics.type === 'text/calendar' && /DTSTART:20261222T070000Z/.test(ics.data) && /DTEND:20261222T073000Z/.test(ics.data) && /UID:B-JD-20261221-100000@/.test(ics.data), 'client email has a calendar file with the right times');
  ok(om.to === 'owner@example.com' && om.opts.replyTo === 'jane@example.com' && /Acme Ltd/.test(om.opts.htmlBody) && /Hello/.test(om.opts.htmlBody), 'owner email: to the script owner, reply-to the client, with all details');
  ok(s.events.length === 1 && /Free consultation: Jane Doe \(B-JD-20261221-100000\)/.test(s.events[0].title) && s.events[0].location === '+254 700 111222', 'calendar event created');
  ok(s.rows('Bookings')[1][15] === s.events[0].id, 'calendar event id saved in the row');
  ok(!day(avail(s), '2026-12-22').includes('10:00'), 'booked time is no longer offered');
  s.setSetting('Notify email', 'bookings@example.com');
  book(s, {time: '11:00', name: 'Ann Lee', email: 'ann@example.com'});
  ok(s.mails[3].to === 'bookings@example.com', 'Notify email setting is used for your notice');
}

// 6. No double bookings, overlaps, gap
{
  const s = fresh();
  book(s);
  const again = book(s, {name: 'Tom Two', email: 'tom@example.com'});
  ok(!again.ok && again.code === 'taken', 'same time twice: second is refused (taken)');
  ok(!book(s, {service: 'Project meeting', time: '09:30', email: 'b@example.com'}).ok, '60 min at 09:30 overlaps 10:00: refused');
  const s2 = fresh(); book(s2);
  ok(book(s2, {service: 'Project meeting', time: '09:00', email: 'c@example.com'}).ok, '60 min 09:00-10:00 right before a 10:00 booking is fine');
  ok(book(s2, {time: '10:30', email: 'd@example.com'}).ok, '10:30 right after 10:00-10:30 is fine with no gap');
  const s3 = fresh(); s3.setSetting('Gap between appointments (minutes)', '15'); book(s3);
  ok(!day(avail(s3), '2026-12-22').includes('10:30') && day(avail(s3), '2026-12-22').includes('11:00'), 'a 15-minute gap blocks 10:30 after a 10:00-10:30 booking');
  ok(!book(s3, {time: '10:30', email: 'e@example.com'}).ok, 'and booking 10:30 directly is refused');
  // two people in the same second with the same initials
  const s4 = fresh(); const a = book(s4), b = book(s4, {time: '11:00', email: 'j2@example.com', name: 'John Dee'});
  ok(a.ref === 'B-JD-20261221-100000' && b.ref === 'B-JD-20261221-100000-2', 'same initials in the same second get -2: ' + b.ref);
}

// 7. Cancelling frees the time
{
  const s = fresh(); book(s);
  s.sheet('Bookings').data[1][2] = 'Cancelled'; s.clearCache();
  ok(day(avail(s), '2026-12-22').includes('10:00'), 'Status "Cancelled" makes the time free again');
  ok(book(s, {email: 'new@example.com', name: 'New Person'}).ok, 'and it can be booked again');
  ok(s.events.length === 2, 'the old calendar event is still there until you tidy up');
  s.run('removeCancelledFromCalendar');
  ok(s.events.length === 1 && /New Person/.test(s.events[0].title) && s.rows('Bookings')[1][15] === '', 'menu "Remove cancelled bookings from my calendar" deletes only the cancelled one');
  const s2 = fresh({advancedCalendar: true}); book(s2, {format: 'Online (Google Meet)'});
  s2.sheet('Bookings').data[1][2] = 'Cancelled'; s2.clearCache();
  ok(day(avail(s2), '2026-12-22').includes('10:00'), 'also for Meet events (made with the Calendar service)');
}

// 8. Calendar busy times
{
  const s = fresh();
  s.addEvent({title: 'Board meeting', start: Date.parse('2026-12-22T11:00:00+03:00'), end: Date.parse('2026-12-22T12:15:00+03:00')});
  s.addEvent({title: 'Holiday', allDay: true, start: Date.parse('2026-12-23T00:00:00+03:00'), end: Date.parse('2026-12-24T00:00:00+03:00')});
  s.addEvent({title: 'Declined', status: 'NO', start: Date.parse('2026-12-22T15:00:00+03:00'), end: Date.parse('2026-12-22T16:00:00+03:00')});
  const t = day(avail(s), '2026-12-22');
  ok(!t.includes('11:00') && !t.includes('11:30') && !t.includes('12:00') && t.includes('12:30') && t.includes('10:30'), 'your calendar event 11:00-12:15 blocks 11:00, 11:30, 12:00');
  ok(t.includes('15:00'), 'events you declined do not block');
  ok(day(avail(s), '2026-12-23').length === 16, 'all-day events do not block the day');
  s.setSetting('Check calendar for busy times', 'No');
  ok(day(avail(s), '2026-12-22').includes('11:00'), 'Check calendar = No ignores your calendar');
  ok(!book(fresh(), {time: '10:00'}).meetLink, 'phone call: no Meet link');
}

// 9. Google Meet link (advanced Calendar service on)
{
  const s = fresh({advancedCalendar: true});
  const r = book(s, {format: 'Online (Google Meet)'});
  ok(r.ok && r.meetLink === 'https://meet.google.com/abc-defg-hij', 'online meeting gets a Google Meet link');
  ok(s.events[0].conference && s.events[0].opts.conferenceDataVersion === 1 && s.events[0].calId === 'primary', 'event created with a Meet request in the main calendar');
  ok(/meet\.google\.com\/abc-defg-hij/.test(s.mails[0].opts.htmlBody) && /Join with the meeting link/.test(s.mails[0].opts.htmlBody), 'client email has the Meet link');
  ok(s.rows('Bookings')[1][14] === 'https://meet.google.com/abc-defg-hij', 'Meet link saved in the row');
  const s2 = fresh(); // advanced service not turned on
  const r2 = book(s2, {format: 'Online (Google Meet)'});
  ok(r2.ok && !r2.meetLink && s2.events.length === 1 && /We will email you the meeting link/.test(s2.mails[0].opts.htmlBody), 'without the service: normal event and "we will email you the link"');
  const r3 = book(fresh(), {format: 'In person at our office'});
  ok(r3.address === 'Tubman St. 100475-00101, Kenya', 'in person: the office address is returned');
}

// 10. Failures never lose a booking
{
  const s = fresh(); s.calendarDown(true);
  const r = book(s);
  ok(r.ok && s.rows('Bookings').length === 2 && s.mails.length === 2, 'calendar down: booking saved and emails still sent');
  const s2 = fresh(); s2.ctx.__mailFail = true;
  ok(book(s2).ok && s2.rows('Bookings').length === 2, 'email failure: booking still saved');
  const s3 = fresh(); s3.ctx.__lockBusy = true;
  const r3 = book(s3);
  ok(!r3.ok && r3.code === 'busy' && s3.rows('Bookings').length === 1, 'lock timeout: friendly "try again", nothing saved');
  const s4 = G.create({now: NOW}); // set-up never run
  const r4 = s4.get({action: 'config'});
  ok(!r4.ok && r4.code === 'server' && s4.logs.some(l => /Set up the sheet/.test(l[1])), 'missing tabs: friendly error, log says to run set-up');
}

// 11. Checking what people send
{
  const s = fresh();
  const bad = book(s, {email: 'not-an-email', name: 'J', consent: false, phone: 'call me'});
  ok(!bad.ok && bad.code === 'invalid' && bad.errors.email && bad.errors.name && bad.errors.consent && bad.errors.phone, 'bad email, short name, no consent, bad phone: all reported');
  ok(book(s, {consent: 'true'}).ok === false, 'consent must be a real yes (true), not text');
  ok(!book(s, {website: 'http://spam'}).ok && s.rows('Bookings').length === 1, 'spam trap field filled: refused, nothing saved');
  ok(book(s, {service: 'Free coffee'}).errors.service, 'unknown service: refused');
  ok(book(s, {format: 'Carrier pigeon'}).errors.format, 'meeting format not in the list: refused');
  ok(book(s, {time: '10:10'}).code === 'taken', 'time not on the grid (10:10): refused');
  ok(book(s, {date: '2026-12-21', time: '15:00'}).code === 'taken', 'today (not allowed): refused');
  ok(book(s, {date: '2027-03-01'}).code === 'taken', 'beyond 30 days: refused');
  ok(book(s, {date: '2026-12-26'}).code === 'taken', 'Saturday: refused');
  ok(book(s, {time: '07:00'}).code === 'taken', 'before opening: refused');
  ok(s.rows('Bookings').length === 1, 'none of the refused requests saved a row');
  ok(s.post({action: 'hack'}).code === 'invalid' && JSON.parse(s.ctx.doPost({postData: {contents: 'not json'}}).content).code === 'invalid', 'unknown action and broken JSON are refused');
  const f = book(s, {name: '=HYPERLINK("http://x","y")', company: '+1 Corp', message: '@admin', email: 'f@example.com'});
  const row = s.rows('Bookings')[1];
  ok(f.ok && row[9] === '=HYPERLINK("http://x","y")' && row[12] === '+1 Corp', 'formula-like text is stored as plain text (an apostrophe stops Sheets running it)');
  const x = book(s, {time: '11:00', name: 'Eve <script>alert(1)</script>', message: '<img src=x onerror=alert(1)>', email: 'eve@example.com'});
  const om = s.mails[s.mails.length - 1].opts.htmlBody;
  ok(x.ok && !/<script>alert/.test(om) && !/<img src=x/.test(om) && /&lt;script&gt;/.test(om), 'typed HTML is escaped in the emails');
  const long = book(s, {time: '11:30', name: 'L'.repeat(500), message: 'm'.repeat(5000), email: 'l@example.com'});
  ok(long.ok && s.rows('Bookings')[3][9].length === 100 && s.rows('Bookings')[3][13].length === 2000, 'very long text is cut to size');
}

// 12. Limit per email
{
  const s = fresh();
  ['10:00', '11:00', '12:00'].forEach(t => book(s, {time: t}));
  const r = book(s, {time: '14:00'});
  ok(!r.ok && r.code === 'limit' && /3 upcoming/.test(r.message), '4th upcoming booking for one email is refused: ' + r.message);
  ok(book(s, {time: '14:00', email: 'JANE@EXAMPLE.COM'}).code === 'limit', 'the email check ignores capital letters');
  s.sheet('Bookings').data[1][2] = 'Cancelled';
  ok(book(s, {time: '14:00'}).ok, 'after a cancellation the person can book again');
}

// 13. Time zones and clock changes
{
  const s = fresh();
  const at = (d, m, tz) => new Date(s.ctx.instant_(d, m, tz)).toISOString();
  ok(at('2027-03-28', 600, 'Europe/Berlin') === '2027-03-28T08:00:00.000Z', 'Berlin summer time day: 10:00 = 08:00 UTC');
  ok(at('2027-03-27', 600, 'Europe/Berlin') === '2027-03-27T09:00:00.000Z', 'Berlin winter time: 10:00 = 09:00 UTC');
  ok(at('2027-10-31', 180, 'Europe/Berlin') === '2027-10-31T02:00:00.000Z', 'Berlin clocks back: 03:00 = 02:00 UTC');
  ok(at('2026-12-22', 600, 'Africa/Nairobi') === '2026-12-22T07:00:00.000Z', 'Nairobi 10:00 = 07:00 UTC');
  s.setSetting('Time zone', 'Europe/Berlin');
  const av = avail(s);
  ok(new Date(av.days[0].slots[0].at).toISOString() === '2026-12-22T08:00:00.000Z' && /Berlin time/.test(av.tzLabel), 'switching to Europe/Berlin: 09:00 Berlin = 08:00 UTC (' + av.tzLabel + ')');
  const r = book(s, {time: '09:00'});
  ok(r.ok && s.rows('Bookings')[1][16] === 'Europe/Berlin', 'booking stores its time zone');
  ok(s.ctx.initials_('Jos\u00e9 \u00c1lvarez-Pe\u00f1a') === 'JAP' && s.ctx.initials_('  ') === 'WEB' && s.ctx.initials_('\u738b\u5c0f\u660e') === 'WEB', 'initials: accents stripped, nothing usable gives WEB');
}

// 14. Cache: a new booking shows at once
{
  const s = fresh();
  ok(day(avail(s), '2026-12-22').includes('10:00'), 'free before');
  book(s);
  ok(!day(avail(s), '2026-12-22').includes('10:00'), 'cached free times are refreshed right after a booking');
}

// 15. Menu helpers work without the Sheet open in a browser
{
  const s = fresh();
  s.run('sendTestEmail');
  ok(s.mails.length === 2 && s.mails[0].to === 'owner@example.com' && /B-TEST-/.test(s.mails[0].subject), 'Send me a test email: both emails go to you');
  s.run('checkSettings');
  const note = s.logs[s.logs.length - 1][1];
  ok(/Nairobi time/.test(note) && /Free days for "Free consultation"/.test(note) && /Google Calendar API service/.test(note), 'Check the settings reports zone, free days and the Meet set-up');
}

const fails = R.filter(x => x.startsWith('FAIL'));
console.log(R.join('\n'));
console.log(`\n${R.length - fails.length}/${R.length} passed`);
process.exit(fails.length ? 1 : 0);
