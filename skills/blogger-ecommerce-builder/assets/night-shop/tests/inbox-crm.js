// Code.gs: discount codes, withdrawal waiver for digital products, Customers tab, follow-ups in the daily report,
// newsletter campaigns (quota, resume, unsubscribe link), and the Settings rows for the email header and footer
// (social media, contact, page links, legal line).
// node tests/inbox-crm.js <Code.gs> [out dir for the email HTML]
const fs = require('fs'), vm = require('vm');
const out = process.argv[3] || '.';
const results = []; const ok = (name, cond, info) => results.push([cond ? 'PASS' : 'FAIL', name, info || '']);
const sheets = {}, mails = [], triggers = [], notes = [];
let quota = 100;
function mkSheet(name, rows) { rows = rows || []; const sh = { rows, name, getName: () => sh.name, getLastRow: () => rows.length,
  getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0), getMaxRows: () => Math.max(rows.length, 100), setColumnWidth() {},
  appendRow: r => rows.push(r.slice()), setFrozenRows() {}, clear() { rows.length = 0; }, setName(n) { delete sheets[sh.name]; sh.name = n; sheets[n] = sh; },
  getActiveRange: () => ({ getRow: () => sh.active || 2 }),
  getRange: (r, c, n, w) => { n = n || 1; w = w || 1; const rg = {
    getValues: () => { const o = []; for (let i = 0; i < n; i++) { const row = rows[r - 1 + i] || []; o.push(Array.from({ length: w }, (_, j) => row[c - 1 + j] === undefined ? '' : row[c - 1 + j])); } return o; },
    getValue: () => rg.getValues()[0][0],
    setValues: v => { v.forEach((x, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; x.forEach((y, j) => rows[r - 1 + i][c - 1 + j] = y); }); return rg; },
    setValue: x => rg.setValues([[x]]), setFontWeight() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; },
    clearContent() { for (let i = 0; i < n; i++) { const row = rows[r - 1 + i]; if (row) for (let j = 0; j < w; j++) row[c - 1 + j] = ''; }
      while (rows.length > 1 && rows[rows.length - 1].every(x => x === '' || x === undefined)) rows.pop(); return rg; },
    setNote(t) { notes.push([sh.name, c, t]); return rg; },
    setDataValidation() { return rg; }, getRow: () => r, getColumn: () => c, getNumRows: () => n, getSheet: () => sh }; return rg; } }; return sh; }
let home = `<div class='shop-settings'>shop_name: Kreislo<br/>currency: EUR<br/>shipping: 4,90<br/>free_shipping_over: 50<br/>bank: Sparkasse Gießen, IBAN DE00 1234</div>
<div class='shop-delivery'>DHL | 4,90 up to 2 kg; 9,90 up to 30 kg | 2–4 working days | /p/delivery.html | Germany</div>`;
const prod = (t, attrs) => ({ entry: { title: { $t: t }, link: [{ rel: 'alternate', href: 'https://x.blogspot.com/' + t + '.html' }], content: { $t: '<div class="product" ' + attrs + '>x</div>' } } });
const feed = { '111': prod('Lamp', 'data-price="40" data-weight="2"'), '222': prod('Ebook', 'data-price="20" data-digital="yes"'), '333': prod('Chair', 'data-price="100" data-weight="8"') };
const cache = {}, props = {};
const pad = n => String(n).padStart(2, '0');
const fmt = (d, tz, p) => p.replace(/yyyy/g, d.getFullYear()).replace(/MM/g, pad(d.getMonth() + 1)).replace(/dd/g, pad(d.getDate()))
  .replace(/HH/g, pad(d.getHours())).replace(/mm/g, pad(d.getMinutes())).replace(/ss/g, pad(d.getSeconds())).replace(/EEEE/g, 'Monday').replace(/MMM/g, 'Dec').replace(/\bd\b/g, d.getDate()).replace(/yy/g, String(d.getFullYear()).slice(-2));
const ui = { alerts: [], answer: 'YES', alert(a, b, c) { ui.alerts.push(b ? a + ' | ' + b : a); return c ? ui.answer : undefined; },
  ButtonSet: { YES_NO: 'YES_NO' }, Button: { YES: 'YES', NO: 'NO' },
  createMenu: () => ({ items: [], addItem(l, f) { ui.menu = (ui.menu || []).concat([[l, f]]); return this; }, addSeparator() { return this; }, addToUi() {} }) };
const dv = () => { const b = { requireValueInList() { return b; }, requireDate() { return b; }, setAllowInvalid() { return b; }, build() { return {}; } }; return b; };
const ctx = { JSON, Date, Math, String, Number, parseInt, parseFloat, isNaN, RegExp, Infinity, encodeURIComponent, Object, Array,
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n], insertSheet: n => (sheets[n] = mkSheet(n)), getUrl: () => 'https://sheet.test/x' }),
    getActiveSheet: () => sheets[ctx.__active || 'Orders'], getUi: () => ui, newDataValidation: dv },
  ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1), WeekDay: { MONDAY: 'MONDAY' },
    getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/X/exec' }),
    newTrigger: f => { const t = { fn: f, getHandlerFunction: () => f }; const tb = { everyDays() { return tb; }, onWeekDay(d) { t.day = d; return tb; }, atHour(h) { t.hour = h; return tb; }, inTimezone() { return tb; }, after(ms) { t.after = ms; return tb; }, create: () => triggers.push(t) };
      return { forSpreadsheet: () => ({ onEdit: () => ({ create: () => triggers.push(t) }) }), timeBased: () => tb }; } },
  MailApp: { sendEmail: m => { quota--; mails.push(m); }, getRemainingDailyQuota: () => quota },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@kreislo.test' }), getScriptTimeZone: () => 'Europe/Berlin' },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
  Utilities: { formatDate: fmt, getUuid: () => 'tok-' + Math.random().toString(36).slice(2).padEnd(30, '0') },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { if (String(v).length > 100000) throw new Error('Argument too large: value'); cache[k] = v; } }) },
  UrlFetchApp: { fetch: u => { if (/feeds/.test(u)) { const id = u.match(/default\/(\d+)/)[1]; return { getResponseCode: () => feed[id] ? 200 : 404, getContentText: () => JSON.stringify(feed[id]) }; }
    return { getContentText: () => home, getResponseCode: () => 200 }; } },
  HtmlService: { createHtmlOutput: h => ({ setTitle: () => h }) },
  ContentService: { createTextOutput: s => ({ setMimeType: () => s }), MimeType: { JSON: 1 } }, Logger: { log: () => {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2], 'utf8') + ";SETTINGS.BLOG_URL='https://x.blogspot.com';SETTINGS.OWNER_EMAIL='boss@kreislo.test';", ctx);
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }));
const get = p => JSON.parse(ctx.doGet({ parameter: p }));
const S = n => sheets[n], rowsOf = n => S(n).rows, col = (n, h) => rowsOf(n)[0].indexOf(h);
const setSetting = (label, v) => { const r = rowsOf('Settings').find(r => r[0] === label); if (!r) throw new Error('no setting ' + label); r[1] = v; ctx.settingsCache_ = null; };
const last = n => rowsOf(n)[rowsOf(n).length - 1];
const cell = (n, row, h) => row[col(n, h)];
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(10, 0, 0, 0); return d; };

// 1. setup: the new tabs and Settings rows
ctx.setup();
ok('setup creates Discounts, Customers and Campaigns tabs', ['Discounts', 'Customers', 'Campaigns'].every(n => S(n)), Object.keys(sheets).join(','));
ok('Discounts tab: inactive WELCOME10 example row', rowsOf('Discounts')[1][0] === 'WELCOME10' && rowsOf('Discounts')[1][8] === 'no', JSON.stringify(rowsOf('Discounts')[1]));
const labels = rowsOf('Settings').map(r => r[0]);
ok('Settings: social, contact, page and legal rows (like River Musa)', ['Instagram link', 'TikTok link', 'Facebook link', 'YouTube link', 'LinkedIn link', 'X (Twitter) link', 'Pinterest link', 'WhatsApp link', 'Telegram link',
  'Tagline', 'Logo link', 'Support email', 'Phone (email footer)', 'Business address', 'Impressum page', 'Privacy page', 'Returns / withdrawal page', 'Contact page',
  'Company name (legal)', 'Managing director / owner', 'Commercial register', 'VAT ID (USt-IdNr.)', 'Email notice (very bottom)', 'Regular customer from (orders)', 'Inactive customer after (days)'].every(l => labels.includes(l)),
  labels.join(' | '));
ok('header notes explain the new tabs', notes.some(n => n[0] === 'Discounts' && /Percent, Amount or Free shipping/.test(n[2])) && notes.some(n => n[0] === 'Customers' && /daily report/.test(n[2])), notes.length);
ok('Shop menu has Customers and campaign items', ['menuUpdateCustomers', 'menuTestCampaign', 'menuSendCampaign'].every(f => { ctx.onOpen(); return (ui.menu || []).some(m => m[1] === f); }), '');

// 2. discount codes: lookup over GET
const D = (code, type, value, extra) => S('Discounts').appendRow([code, type, value, ...(extra || ['', '', '', 0, '', 'yes'])]);
D('SPRING10', 'Percent', 10);
D('MINUS5', 'Amount', 5, [30, '', '', 0, 'yes', 'yes']);
D('SHIPFREE', 'Free shipping', '', ['', '', '', 0, '', '']);
D('OLD', 'Percent', 20, ['', '01.01.2020', '', 0, '', 'yes']);
D('LIMITED', 'Amount', 50, ['', '', 1, 1, '', 'yes']);
D('PAUSED', 'Percent', 15, ['', '', '', 0, '', 'no']);
ok('lookup: spring10 (small letters) is 10 %', JSON.stringify(get({ discount: 'spring10' })) === JSON.stringify({ ok: true, code: 'SPRING10', type: 'percent', value: 10, min: 0, once: false }), JSON.stringify(get({ discount: 'spring10' })));
ok('lookup: amount with minimum, free shipping', get({ discount: 'MINUS5' }).min === 30 && get({ discount: 'SHIPFREE' }).type === 'freeship', JSON.stringify(get({ discount: 'MINUS5' })));
ok('lookup: unknown, expired, used up, paused, WELCOME10 not active', !get({ discount: 'NOPE' }).ok && /expired/.test(get({ discount: 'OLD' }).error) && /used up/.test(get({ discount: 'LIMITED' }).error)
  && /not active/.test(get({ discount: 'PAUSED' }).error) && /not active/.test(get({ discount: 'WELCOME10' }).error), get({ discount: 'OLD' }).error);
ok('lookup: junk refused without reading the sheet', !get({ discount: '<script>' }).ok && !get({ discount: 'a' }).ok, '');

// 3. orders with codes
const cust = (o) => Object.assign({ name: 'Amina Otieno', phone: '+49 170 5550001', email: 'amina@example.com', street: 'Weg 1', postcode: '35390', city: 'Gießen', country: 'Germany', delivery: 'DHL', payment: 'Bank transfer' }, o || {});
mails.length = 0;
let r = post({ orderId: 'LAM-1', method: 'order', customer: cust(), items: [{ id: '111', qty: 1 }], discountCode: 'spring10' });
let row = last('Orders');
ok('10 % on 40 € = 36 € + 4,90 shipping = 40,90 €', r.ok && r.total === 40.9 && cell('Orders', row, 'Discount code') === 'SPRING10' && cell('Orders', row, 'Discount') === 4 && cell('Orders', row, 'Subtotal') === 40, JSON.stringify(r));
ok('Used counted in the Discounts tab', rowsOf('Discounts').find(x => x[0] === 'SPRING10')[6] === 1, '');
const buyer = mails.find(m => m.to === 'amina@example.com'), owner = mails.find(m => /New order/.test(m.subject));
ok('emails show the discount row (HTML + text)', /Discount · SPRING10/.test(buyer.htmlBody) && /-4,00 €/.test(buyer.htmlBody) && /Discount \(SPRING10\): -4,00 €/.test(owner.body), '');
fs.writeFileSync(out + '/r6-buyer-discount.html', buyer.htmlBody);
r = post({ orderId: 'LAM-2', method: 'order', customer: cust({ email: 'b@example.com', phone: '+49 2' }), items: [{ id: '111', qty: 1 }], discountCode: 'MINUS5' });
ok('amount 5 € with 30 € minimum: 40 - 5 + 4,90 = 39,90', r.ok && r.total === 39.9, JSON.stringify(r));
r = post({ orderId: 'LAM-3', method: 'order', customer: cust({ email: 'c@example.com', phone: '+49 3', waiver: true }), items: [{ id: '222', qty: 1 }], discountCode: 'MINUS5' });
ok('below the minimum: website order refused with the amount', !r.ok && /valid from 30,00 €/.test(r.error), JSON.stringify(r));
r = post({ orderId: 'CHA-1', method: 'order', customer: cust({ email: 'd@example.com', phone: '+49 4' }), items: [{ id: '333', qty: 1 }], discountCode: 'SHIPFREE' });
ok('free shipping code: 100 € chair, 9,90 shipping dropped', r.ok && r.total === 100 && cell('Orders', last('Orders'), 'Shipping') === 0, JSON.stringify(r));
r = post({ orderId: 'LAM-4', method: 'order', customer: cust({ email: 'e@example.com', phone: '+49 5' }), items: [{ id: '111', qty: 2 }], discountCode: 'SPRING10' });
ok('free_shipping_over counts after the discount: 80 - 8 = 72 ≥ 50, no shipping', r.ok && r.total === 72, JSON.stringify(r));
r = post({ orderId: 'LAM-5', method: 'order', customer: cust({ email: 'amina@example.com' }), items: [{ id: '111', qty: 1 }], discountCode: 'MINUS5' });
ok('once per customer: Amina already used MINUS5? no → ok', r.ok, JSON.stringify(r));
r = post({ orderId: 'LAM-6', method: 'order', customer: cust({ email: 'AMINA@example.com', phone: '0170 5550001' }), items: [{ id: '111', qty: 1 }], discountCode: 'MINUS5' });
ok('once per customer: second use by the same email / phone refused', !r.ok && /already used/.test(r.error), JSON.stringify(r));
r = post({ orderId: 'LAM-6', method: 'order', customer: cust({ email: 'AMINA@example.com', phone: '0170 5550001' }), items: [{ id: '111', qty: 1 }] });
ok('same buyer without the code: fine (44,90)', r.ok && r.total === 44.9, JSON.stringify(r));
r = post({ orderId: 'LAM-7', method: 'order', customer: cust({ email: 'f@example.com', phone: '+49 6' }), items: [{ id: '111', qty: 1 }], discountCode: 'OLD' });
ok('expired code refused for a website order', !r.ok && /expired/.test(r.error), JSON.stringify(r));
mails.length = 0;
r = post({ orderId: 'LAM-8', method: 'whatsapp', customer: cust({ email: 'g@example.com', phone: '+49 7' }), items: [{ id: '111', qty: 1 }], discountCode: 'OLD' });
row = last('Orders');
ok('chat order with a bad code: saved at full price, code noted as refused', r.ok && r.total === 44.9 && /^OLD \(refused: this code has expired\)$/.test(cell('Orders', row, 'Discount code')), cell('Orders', row, 'Discount code'));
setSetting('Email me for chat orders', 'yes'); mails.length = 0;
post({ orderId: 'LAM-9', method: 'telegram', customer: cust({ email: 'h@example.com', phone: '+49 8' }), items: [{ id: '111', qty: 1 }], discountCode: 'nope' });
ok('owner alert warns about a refused code in a chat order', /Discount code NOPE \(refused/.test(mails[0].htmlBody), '');
setSetting('Email me for chat orders', 'no');
rowsOf('Discounts').find(x => x[0] === 'LIMITED')[6] = 0;
r = post({ orderId: 'LAM-10', method: 'order', customer: cust({ email: 'i@example.com', phone: '+49 9' }), items: [{ id: '111', qty: 1 }], discountCode: 'LIMITED' });
ok('amount bigger than the products: capped at 40 €, only shipping left', r.ok && r.total === 4.9, JSON.stringify(r));
ok('max uses reached after that order', /used up/.test(get({ discount: 'LIMITED' }).error), '');

// 4. withdrawal waiver for digital products
r = post({ orderId: 'EBO-1', method: 'order', customer: { name: 'Dee', phone: '+49 11', email: 'dee@example.com' }, items: [{ id: '222', qty: 1 }] });
ok('digital website order without the waiver: refused', !r.ok && /right of withdrawal/.test(r.error), JSON.stringify(r));
mails.length = 0;
r = post({ orderId: 'EBO-2', method: 'order', customer: { name: 'Dee', phone: '+49 11', email: 'dee@example.com', waiver: true }, items: [{ id: '222', qty: 1 }] });
row = last('Orders');
ok('with the waiver: saved as "Agreed <date time>"', r.ok && /^Agreed \d\d\.\d\d\.\d{4} \d\d:\d\d$/.test(cell('Orders', row, 'Withdrawal waiver')), cell('Orders', row, 'Withdrawal waiver'));
const dmail = mails.find(m => m.to === 'dee@example.com');
ok('buyer email confirms the waiver (durable medium, § 356 (5) BGB)', /356 \(5\) BGB/.test(dmail.htmlBody) && /Agreed on/.test(dmail.htmlBody) && /356 \(5\) BGB/.test(dmail.body), '');
fs.writeFileSync(out + '/r6-buyer-waiver.html', dmail.htmlBody);
ok('physical-only order: waiver column "n/a"', cell('Orders', rowsOf('Orders')[1], 'Withdrawal waiver') === 'n/a', cell('Orders', rowsOf('Orders')[1], 'Withdrawal waiver'));
r = post({ orderId: 'EBO-3', method: 'email', customer: { name: 'Eve', phone: '+49 12', email: 'eve@example.com' }, items: [{ id: '222', qty: 1 }] });
ok('chat order without the waiver: saved, column "Not confirmed"', r.ok && cell('Orders', last('Orders'), 'Withdrawal waiver') === 'Not confirmed', cell('Orders', last('Orders'), 'Withdrawal waiver'));
// the download email repeats the confirmation
S('Downloads').rows.forEach(x => { if (x[0] === 'Ebook') x[2] = 'https://drive.test/ebook'; });
const ebo2 = rowsOf('Orders').findIndex(x => x[col('Orders', 'Email')] === 'dee@example.com' && /^Agreed/.test(x[col('Orders', 'Withdrawal waiver')])) + 1;
mails.length = 0; ctx.__active = 'Orders'; S('Orders').active = ebo2; ctx.menuSendDownloads();
const dl = mails.find(m => /download/.test(m.subject));
ok('download email repeats the waiver confirmation', dl && /356 \(5\) BGB/.test(dl.htmlBody) && /356 \(5\) BGB/.test(dl.body), dl && dl.subject);

// 5. Customers tab
S('Requests').appendRow([daysAgo(3), 'Kenya shipment', 'Joseph K', '', '+254 711 000111', '', 'Fridge to Nairobi', 'New', 'en', 'p']);
S('Requests').appendRow([daysAgo(1), 'Fulfilment quote', 'Amina O.', 'amina@example.com', '', 'Amina Ltd', 'Quote', 'New', 'de', 'p']);
S('Newsletter').appendRow([daysAgo(5), 'news@example.com', 'Subscribed', daysAgo(5), 'en', 'p', 'tok-news-1234567890123456789', '', '']);
S('Newsletter').appendRow([daysAgo(5), 'amina@example.com', 'Subscribed', daysAgo(5), 'de', 'p', 'tok-amina-123456789012345678', '', '']);
// an old customer for "Inactive"
S('Orders').appendRow(['OLD-1', daysAgo(400), 'Paid', 'Website', 'PayPal', 'Old Timer', "'+49 99", 'old@example.com', 's', 'pc', 'Berlin', 'Germany', '', '1 x Lamp', 40, 0, 40, 'EUR', 'en', 'p', 'DHL', '', 2, 'n/a', 'New customer', '', '', '', 'n/a']);
ctx.menuUpdateCustomers();
const C = () => rowsOf('Customers').slice(1).map(x => Object.fromEntries(rowsOf('Customers')[0].map((h, i) => [h, x[i]])));
const byEmail = e => C().find(c => String(c.Email).toLowerCase() === e);
let amina = byEmail('amina@example.com');
ok('Amina: one row for her orders, request and newsletter (email in capitals and phone 0170… merged)', amina && amina.Orders === 3 && amina.Requests === 1 && amina.Newsletter === 'Subscribed' && C().filter(c => /amina@/i.test(c.Email)).length === 1 && amina.Email === 'amina@example.com', JSON.stringify(amina));
ok('Amina: stage Returning (3 orders), total spent, first/last order', amina.Stage === 'Returning' && amina['Total spent'] === 125.7 && amina['First order'] instanceof Date, JSON.stringify([amina.Stage, amina['Total spent']]));
ok('IDs C-0001 …; chat orders not counted until their Status is changed', /^C-\d{4}$/.test(amina['Customer ID']) && byEmail('g@example.com').Orders === 0 && byEmail('g@example.com').Stage === 'Lead', JSON.stringify(byEmail('g@example.com')));
ok('request only → Lead; newsletter only → Subscriber; 400 days ago → Inactive', C().find(c => c.Name === 'Joseph K').Stage === 'Lead' && byEmail('news@example.com').Stage === 'Subscriber' && byEmail('old@example.com').Stage === 'Inactive', '');
// your own columns survive a rebuild; IDs stay
const aRow = rowsOf('Customers').find(x => String(x[2]).toLowerCase() === 'amina@example.com');
const aId = aRow[0];
aRow[col('Customers', 'Tags')] = 'trader, Kenya'; aRow[col('Customers', 'Notes')] = 'Wants a <b>bulk</b> price'; aRow[col('Customers', 'Next contact')] = daysAgo(2);
S('Customers').appendRow(['', 'Walk-in Bob', '', '', '', '', '', '', '', '', '', '', '', '', '', 'met at the fair', '', '']);
rowsOf('Orders').find(x => x[col('Orders', 'Email')] === 'g@example.com')[col('Orders', 'Status')] = 'Paid';
ctx.updateCustomers_();
amina = byEmail('amina@example.com');
ok('rebuild keeps Customer ID, Tags, Notes, Next contact', amina['Customer ID'] === aId && amina.Tags === 'trader, Kenya' && /bulk/.test(amina.Notes) && amina['Next contact'] instanceof Date, JSON.stringify(amina));
ok('a row you typed yourself stays', C().some(c => c.Name === 'Walk-in Bob' && c.Tags === 'met at the fair'), '');
ok('chat order counts once its Status is changed (Paid)', byEmail('g@example.com').Orders === 1 && byEmail('g@example.com').Stage === 'New', JSON.stringify(byEmail('g@example.com')));
setSetting('Regular customer from (orders)', '3'); ctx.updateCustomers_();
ok('"Regular customer from" setting: Amina with 3 orders is Regular', byEmail('amina@example.com').Stage === 'Regular', byEmail('amina@example.com').Stage);

// 6. follow-ups in the daily report
mails.length = 0; ctx.sendDailyReport(); const daily = mails[0];
ok('daily report: "Follow-ups due" with name, late days, notes (escaped), tags', /Follow-ups due \(1\)/.test(daily.htmlBody) && /Amina/.test(daily.htmlBody) && /2 days late/.test(daily.htmlBody) && /&lt;b&gt;bulk&lt;\/b&gt;/.test(daily.htmlBody) && /Tags: trader, Kenya/.test(daily.htmlBody), '');
ok('daily subject counts the follow-up', /1 follow-up/.test(daily.subject), daily.subject);
fs.writeFileSync(out + '/r6-daily-followups.html', daily.htmlBody);

// 7. campaigns
for (let i = 0; i < 6; i++) S('Newsletter').appendRow([daysAgo(2), 'sub' + i + '@example.com', 'Subscribed', daysAgo(2), i < 2 ? 'de' : 'en', 'p', 'tok-sub' + i + '-12345678901234567890', '', '']);
S('Newsletter').appendRow([daysAgo(2), 'pending@example.com', 'Waiting for confirmation', '', 'en', 'p', 'tok-pend-12345678901234567890', '', '']);
S('Newsletter').appendRow([daysAgo(2), 'gone@example.com', 'Unsubscribed', '', 'en', 'p', 'tok-gone-12345678901234567890', '', '']);
S('Newsletter').appendRow([daysAgo(1), 'SUB0@example.com', 'Subscribed', daysAgo(1), 'de', 'p', 'tok-dupe-12345678901234567890', '', '']);
S('Campaigns').appendRow(['January sale', 'New year, <new> prices', 'Hello!\n\nAll lamps 20 % off this week.\nOnly online.', 'See the lamps', '/p/lamps.html', '', 'Draft', '', '']);
ctx.__active = 'Campaigns'; S('Campaigns').active = 2; mails.length = 0;
ctx.menuTestCampaign();
ok('test: one preview to the owner, nobody else, Status unchanged', mails.length === 1 && mails[0].to === 'boss@kreislo.test' && /^\[Preview\] New year/.test(mails[0].subject) && rowsOf('Campaigns')[1][6] === 'Draft', mails.map(m => m.to).join(','));
const pv = mails[0].htmlBody;
ok('campaign HTML: text escaped, paragraphs, button with full link, unsubscribe link', !/<new>/.test(pv) && /Hello!<\/p>/.test(pv) && /this week\.<br>Only online/.test(pv) && /href="https:\/\/x\.blogspot\.com\/p\/lamps\.html"/.test(pv) && /\?unsubscribe=/.test(pv), '');
setSetting('Test mode: send every email to', 'me@kreislo.test'); mails.length = 0; ctx.menuSendCampaign();
ok('test mode on: campaign is not sent to subscribers', mails.length === 0 && /Test mode is on/.test(ui.alerts[ui.alerts.length - 1]), ui.alerts[ui.alerts.length - 1]);
setSetting('Test mode: send every email to', '');
quota = 14; mails.length = 0; ctx.menuSendCampaign();
const first = mails.map(m => m.to);
ok('confirm dialog names the number of subscribers and the limit', ui.alerts.some(a => /To 8 confirmed subscribers/.test(a) && /about 4 more emails today/.test(a)), ui.alerts.slice(-2).join(' || '));
ok('quota: stops with 10 emails left, each with its own unsubscribe token', mails.length === 4 && mails.every(m => /\?unsubscribe=tok-/.test(m.htmlBody)) && new Set(mails.map(m => m.htmlBody.match(/unsubscribe=([\w-]+)/)[1])).size === 4, first.join(','));
ok('only confirmed subscribers; pending, unsubscribed and duplicates skipped', !first.some(e => /pending|gone|SUB0/.test(e)), first.join(','));
ok('Status "Paused … tomorrow", resume trigger after ~20 h', /^Paused: 4 left, continues tomorrow/.test(rowsOf('Campaigns')[1][6]) && rowsOf('Campaigns')[1][7] === 4 && triggers.some(t => t.fn === 'resumeCampaigns' && t.after === 20 * 3600 * 1000), rowsOf('Campaigns')[1][6]);
ok('Newsletter tab: Last campaign written for those 4', rowsOf('Newsletter').filter(x => x[7] === 'January sale').length === 4, '');
quota = 100; mails.length = 0; ctx.resumeCampaigns();
ok('resume: the other 4 get it, nobody twice, Status Sent, trigger removed', mails.length === 4 && !mails.some(m => first.includes(m.to)) && rowsOf('Campaigns')[1][6] === 'Sent' && rowsOf('Campaigns')[1][7] === 8 && !triggers.some(t => t.fn === 'resumeCampaigns'), mails.map(m => m.to).join(','));
mails.length = 0; ctx.menuSendCampaign();
ok('sending again: nobody left, nothing sent', mails.length === 0 && /Nobody to send to/.test(ui.alerts[ui.alerts.length - 1]), ui.alerts[ui.alerts.length - 1]);
S('Campaigns').appendRow(['Neujahr', 'Neue Preise', 'Hallo!', '', '', 'de', 'Draft', '', '']); S('Campaigns').active = 3; mails.length = 0; ctx.menuSendCampaign();
ok('language "de": only German sign-ups', mails.length === 3 && mails.every(m => /sub0|sub1|amina/.test(m.to)), mails.map(m => m.to).join(','));
S('Campaigns').appendRow(['', '', '', '', '', '', '', '', '']); S('Campaigns').active = 4; mails.length = 0; ctx.menuSendCampaign();
ok('empty campaign row: asks for Subject and Message', mails.length === 0 && /Subject and a Message/.test(ui.alerts[ui.alerts.length - 1]), '');
// unsubscribe link from a campaign works
const tok = rowsOf('Newsletter').find(x => x[1] === 'sub3@example.com')[6];
ctx.doGet({ parameter: { unsubscribe: tok } });
ok('unsubscribe from the campaign email: Status Unsubscribed', rowsOf('Newsletter').find(x => x[1] === 'sub3@example.com')[2] === 'Unsubscribed', '');

// 8. email header and footer from the Settings tab
setSetting('Instagram link', 'https://www.instagram.com/kreislo'); setSetting('TikTok link', 'https://www.tiktok.com/@kreislo');
setSetting('WhatsApp link', 'https://wa.me/4915700000000'); setSetting('YouTube link', 'javascript:alert(1)');
setSetting('Tagline', 'Second life for good things'); setSetting('Support email', 'hello@kreislo.test'); setSetting('Business address', 'Musterweg 1, 35390 Gießen');
setSetting('Impressum page', '/p/impressum.html'); setSetting('Privacy page', 'https://x.blogspot.com/p/privacy.html'); setSetting('Contact page', 'not a link');
setSetting('Company name (legal)', 'Kreislo UG (haftungsbeschränkt)'); setSetting('Managing director / owner', 'A. Owner'); setSetting('VAT ID (USt-IdNr.)', 'DE123456789');
setSetting('Email notice (very bottom)', 'This email is for the addressee only.');
mails.length = 0;
post({ orderId: 'LAM-20', method: 'order', customer: cust({ email: 'z@example.com', phone: '+49 20' }), items: [{ id: '111', qty: 1 }] });
const f = mails.find(m => m.to === 'z@example.com').htmlBody;
ok('footer: social buttons (https only, text labels, no SVG), in the Settings order', /href="https:\/\/www\.instagram\.com\/kreislo"[^>]*>Instagram</.test(f) && />TikTok</.test(f) && />WhatsApp</.test(f) && !/javascript:/.test(f) && !/>YouTube</.test(f) && !/<svg/.test(f), '');
ok('footer: page links (relative → blog address), bad link left out', /href="https:\/\/x\.blogspot\.com\/p\/impressum\.html"[^>]*>Impressum</.test(f) && />Privacy</.test(f) && !/>Contact</.test(f), '');
ok('footer: support email, legal line, address, small print', /mailto:hello@kreislo\.test/.test(f) && /Kreislo UG \(haftungsbeschränkt\) &nbsp;·&nbsp; Managing director: A\. Owner &nbsp;·&nbsp; VAT ID: DE123456789/.test(f) && /Musterweg 1, 35390 Gießen/.test(f) && /addressee only/.test(f), '');
ok('header: tagline under the shop name', /Second life for good things/.test(f), '');
setSetting('Logo link', 'https://x.blogspot.com/logo.png');
mails.length = 0; post({ orderId: 'LAM-21', method: 'order', customer: cust({ email: 'y@example.com', phone: '+49 21' }), items: [{ id: '111', qty: 1 }] });
ok('logo link: picture in the header instead of the name', /<img src="https:\/\/x\.blogspot\.com\/logo\.png" alt="Kreislo"/.test(mails.find(m => m.to === 'y@example.com').htmlBody), '');
fs.writeFileSync(out + '/r6-footer.html', mails.find(m => m.to === 'y@example.com').htmlBody);
setSetting('Instagram link', ''); setSetting('TikTok link', ''); setSetting('WhatsApp link', '');
mails.length = 0; post({ orderId: 'LAM-22', method: 'order', customer: cust({ email: 'x@example.com', phone: '+49 22' }), items: [{ id: '111', qty: 1 }] });
ok('no social links filled: no button row', !/Instagram|TikTok/.test(mails.find(m => m.to === 'x@example.com').htmlBody), '');

// 9. weekly report lists the discount codes (orders of the last 7 days, today not included)
rowsOf('Orders').slice(1).forEach(x => { if (x[col('Orders', 'Discount code')]) x[1] = daysAgo(1); });
mails.length = 0; ctx.sendWeeklyReport();
ok('weekly report: "Discount codes used" table', /Discount codes used/.test(mails[0].htmlBody) && /SPRING10/.test(mails[0].htmlBody) && !/refused/.test(mails[0].htmlBody.split('Discount codes used')[1] || ''), '');

// 10. a huge Shop settings gadget (e.g. a pasted picture) must not stop setup: the cache refuses over 100 KB
home = home.replace('currency: EUR<br/>', 'currency: EUR<br/>' + ('note: ' + 'x'.repeat(2000) + '<br/>').repeat(80));
Object.keys(cache).forEach(k => delete cache[k]); ctx.settingsCache_ = null;
let err = '';
try { ctx.setup(); } catch (x) { err = String(x); }
ok('setup with a 160 KB settings gadget: no "Argument too large", settings still read', !err && ctx.shopSettings_().currency === 'EUR' && ctx.shopSettings_().name === 'Kreislo', err);
r = post({ orderId: 'LAM-30', method: 'order', customer: cust({ email: 'w@example.com', phone: '+49 30' }), items: [{ id: '111', qty: 1 }] });
ok('orders still work with the huge gadget', r.ok && r.total === 44.9, JSON.stringify(r));

const fails = results.filter(r => r[0] === 'FAIL');
results.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '→ ' + r[2] : ''));
console.log(`\n${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
