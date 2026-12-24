// A small stand-in for Google Apps Script, so booking/apps-script/Code.gs can be tested in Node.
// It runs the real Code.gs in a sandbox with in-memory Sheets, Calendar, Mail, Cache and Lock,
// and a clock you can set. Usage:
//   const sim = require('./gas-sim').create({now: '2026-12-21T10:00:00+03:00'});
//   sim.run('setup'); sim.get({action: 'config'}); sim.post({action: 'book', ...});
// Other projects: create({code: [file1.gs, file2.gs], ui: true}) loads those files instead (client-interest/tests uses this).
const fs = require('fs'), path = require('path'), vm = require('vm');
const BOOKING_CODE = path.join(__dirname, '..', 'apps-script', 'Code.gs');

function create(opts) {
  opts = opts || {};
  let nowMs = new Date(opts.now || Date.now()).getTime();
  const SS_TZ = opts.spreadsheetTz || 'Europe/Berlin';
  const mails = [], events = [], logs = [], alerts = [], prompts = [], menus = [], dialogs = [], triggers = [], searches = [], inbox = [];
  const props = new Map(); const translations = [];

  // ----- clock -----
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(nowMs); else super(...a); }
    static now() { return nowMs; }
  }

  // ----- Utilities.formatDate (Java SimpleDateFormat subset) -----
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function zparts(d, tz) {
    const f = new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', timeZoneName: 'short'});
    const o = {}; f.formatToParts(d).forEach(p => { o[p.type] = p.value; });
    const utc = RealDate.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second);
    const off = Math.round((utc - Math.floor(d.getTime() / 1000) * 1000) / 60000);
    return {y: +o.year, M: +o.month, d: +o.day, H: +o.hour, m: +o.minute, s: +o.second, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), off, name: o.timeZoneName};
  }
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  function formatDate(date, tz, pattern) {
    if (!(date instanceof RealDate)) throw new Error('formatDate needs a Date');
    new Intl.DateTimeFormat('en-US', {timeZone: tz}); // throws RangeError on a bad zone, like Apps Script
    const p = zparts(date, tz);
    return pattern.replace(/'([^']*)'|y+|M+|d+|H+|m+|s+|E+|Z|z/g, (t, lit) => {
      if (lit !== undefined) return lit;
      switch (t[0]) {
        case 'y': return pad(p.y, 4);
        case 'M': return t.length >= 4 ? MON[p.M - 1] : t.length === 3 ? MON[p.M - 1].slice(0, 3) : pad(p.M, t.length);
        case 'd': return pad(p.d, t.length);
        case 'H': return pad(p.H, t.length);
        case 'm': return pad(p.m, t.length);
        case 's': return pad(p.s, t.length);
        case 'E': return t.length >= 4 ? WD[p.wd] : WD[p.wd].slice(0, 3);
        case 'Z': { const a = Math.abs(p.off); return (p.off < 0 ? '-' : '+') + pad(Math.floor(a / 60)) + pad(a % 60); }
        case 'z': return tz === 'Africa/Nairobi' ? 'EAT' : p.name; // Java names Nairobi "EAT"; Intl says GMT+3
      }
      return t;
    });
  }

  // ----- Sheets -----
  function makeSheet(name) {
    const sh = {
      name, data: [], formats: {}, maxRows: 1000,
      getName: () => name,
      getLastRow: () => { for (let r = sh.data.length; r > 0; r--) if ((sh.data[r - 1] || []).some(v => v !== '' && v !== undefined && v !== null)) return r; return 0; },
      getLastColumn: () => Math.max(0, ...sh.data.map(r => r.length)),
      getMaxRows: () => Math.max(sh.maxRows, sh.data.length),
      getRange: (r, c, nr = 1, nc = 1) => { if (typeof r === 'string') { const a = a1(r, sh); return range(sh, a[0], a[1], a[2], a[3]); } return range(sh, r, c, nr, nc); },
      charts: [], hidden: false,
      getCharts: () => sh.charts.slice(), removeChart: c => { const i = sh.charts.indexOf(c); if (i >= 0) sh.charts.splice(i, 1); },
      newChart: () => chartBuilder({type: null, ranges: [], options: {}, pos: null}, null),
      insertChart: c => { sh.charts.push(c); },
      updateChart: c => { const i = sh.charts.findIndex(x => x.__id === c.__id); if (i < 0) throw new Error('chart not on sheet'); sh.charts[i] = c; },
      hideSheet: () => { sh.hidden = true; return sh; },
      setColumnWidths: () => sh,
      getDataRange: () => range(sh, 1, 1, Math.max(sh.getLastRow(), 1), Math.max(sh.getLastColumn(), 1)),
      appendRow: (vals) => { const r = sh.getLastRow() + 1; sh.data[r - 1] = vals.map(v => store(sh, r, null, v)); return sh; },
      setColumnWidth: () => sh, setFrozenRows: () => sh, setRowHeight: () => sh, setRowHeightsForced: () => sh, setTabColor: () => sh,
      getRangeList: list => { const rs = list.map(x => sh.getRange(x)); const l = {}; ['setBackground', 'setFontWeight', 'setFontColor', 'setFontSize', 'setWrap', 'setFontStyle'].forEach(k => { l[k] = () => l; }); l.ranges = rs; return l; },
      clear: () => { sh.data = []; return sh; }
    };
    return sh;
  }
  // A1 notation: 'B2', 'A2:B3', 'R2:R' (open-ended column)
  function a1(ref, sh) {
    const col = t => t.split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
    const m = String(ref).toUpperCase().match(/^([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/);
    if (!m) throw new Error('bad A1 ' + ref);
    const r1 = +m[2] || 1, c1 = col(m[1]);
    if (!m[3]) return [r1, c1, 1, 1];
    const r2 = m[4] ? +m[4] : Math.max(sh.maxRows, r1), c2 = col(m[3]);
    return [r1, c1, r2 - r1 + 1, c2 - c1 + 1];
  }
  // Charts: a builder that records type, ranges, position and options (enough to check a dashboard).
  let chartSeq = 0;
  function chartBuilder(state, id) {
    const st = JSON.parse(JSON.stringify({type: state.type, options: state.options, pos: state.pos}));
    st.ranges = state.ranges.slice();
    const b = {
      setChartType: t => { st.type = t; return b; }, addRange: r => { st.ranges.push(r); return b; },
      setNumHeaders: n => { st.numHeaders = n; return b; }, setOption: (k, v) => { st.options[k] = JSON.parse(JSON.stringify(v)); return b; },
      setPosition: (row, col, ox, oy) => { st.pos = {row, col}; return b; },
      build: () => { if (id && state.type === 'PIE' && st.type !== 'PIE') throw new Error('Exception: Service Spreadsheets failed while accessing document'); // like Google: a pie cannot be changed into a bar
        const c = {__id: id || ++chartSeq, type: st.type, ranges: st.ranges, pos: st.pos, options: st.options, numHeaders: st.numHeaders,
        getOptions: () => ({get: k => st.options[k]}), modify: () => chartBuilder(st, c.__id),
        getAs: type => { const bl = { name: '', type, bytes: [137, 80, 78, 71, c.__id], getBytes: () => bl.bytes, getContentType: () => type, setName: n => { bl.name = n; return bl; }, getName: () => bl.name }; return bl; }}; return c; }
    };
    return b;
  }
  // Text cells keep text; a leading apostrophe is hidden like in Sheets.
  function store(sh, r, c, v) { if (typeof v === 'string' && v.charAt(0) === "'") return v.slice(1); return v; }
  function range(sh, r, c, nr, nc) {
    const rg = {
      getValues: () => { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.data[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined || v === null ? '' : v); } out.push(row); } return out; },
      setValues: (vals) => { vals.forEach((row, i) => row.forEach((v, j) => { const rr = r - 1 + i; sh.data[rr] = sh.data[rr] || []; sh.data[rr][c - 1 + j] = store(sh, rr + 1, c + j, v); })); return rg; },
      getValue: () => rg.getValues()[0][0],
      setValue: (v) => { sh.data[r - 1] = sh.data[r - 1] || []; sh.data[r - 1][c - 1] = store(sh, r, c, v); return rg; },
      setNumberFormat: () => rg, setFontStyle: () => rg, setBackground: () => rg, setFontColor: () => rg, setFontWeight: () => rg, setFontFamily: () => rg,
      setDataValidation: () => rg, setFontSize: () => rg, setWrap: () => rg, setHorizontalAlignment: () => rg, merge: () => rg, setVerticalAlignment: () => rg, setBorder: () => rg,
      clearContent: () => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const row = sh.data[r - 1 + i]; if (row) row[c - 1 + j] = ''; } return rg; },
      offset: (dr, dc, nr2, nc2) => range(sh, r + dr, c + dc, nr2 || nr, nc2 || nc), getA1: () => [r, c, nr, nc],
      getSheet: () => sh, getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc,
      setNote: n => { sh.notes = sh.notes || {}; sh.notes[r + ',' + c] = n; return rg; }, getNote: () => ((sh.notes || {})[r + ',' + c] || '')
    };
    return rg;
  }
  function makeBook(list) {
    const shs = list.map(([n, rows]) => { const s = makeSheet(n); s.data = rows.map(r => r.slice()); return s; });
    return { getSheetByName: n => shs.find(s => s.name === n) || null, getSheets: () => shs.slice(), sheets: shs };
  }
  const books = {}; Object.keys(opts.books || {}).forEach(id => { books[id] = makeBook(opts.books[id]); });
  const sheets = [makeSheet('Sheet1')];
  const ss = {
    getSheetByName: n => sheets.find(s => s.name === n) || null,
    insertSheet: (n, idx) => { const s = makeSheet(n); if (idx === undefined) sheets.push(s); else sheets.splice(idx, 0, s); return s; },
    getSheets: () => sheets.slice(), getEditors: () => (ctx.__editors || []).map(e => ({ getEmail: () => e })),
    deleteSheet: s => { const i = sheets.indexOf(s); if (i >= 0) sheets.splice(i, 1); },
    getSpreadsheetTimeZone: () => SS_TZ
  };

  // ----- Calendar -----
  let calFail = false;
  function makeEvent(e) {
    return { getId: () => e.id, isAllDayEvent: () => !!e.allDay, getMyStatus: () => e.status || 'OWNER',
      getStartTime: () => new FakeDate(e.start), getEndTime: () => new FakeDate(e.end), getTitle: () => e.title };
  }
  const calendar = {
    getEvents: (a, b) => events.filter(e => e.start < b.getTime() && e.end > a.getTime()).map(makeEvent),
    getEventById: id => { const e = events.find(x => x.id === id); return e ? Object.assign(makeEvent(e), {deleteEvent: () => events.splice(events.indexOf(e), 1)}) : null; },
    createEvent: (title, a, b, o) => { if (calFail) throw new Error('Calendar is down'); const e = {id: 'ev' + (events.length + 1) + '@google.com', title, start: a.getTime(), end: b.getTime(), description: o && o.description, location: o && o.location}; events.push(e); return makeEvent(e); }
  };
  const advancedCalendar = { Events: { insert: (res, calId, o) => {
    if (calFail) throw new Error('Calendar is down');
    const e = {id: 'adv' + (events.length + 1), title: res.summary, start: new RealDate(res.start.dateTime).getTime(), end: new RealDate(res.end.dateTime).getTime(), description: res.description, location: res.location, conference: res.conferenceData, calId, opts: o};
    events.push(e);
    e.id = 'adv' + events.length + '@google.com';
    return {id: 'adv' + events.length, iCalUID: e.id, hangoutLink: res.conferenceData ? 'https://meet.google.com/abc-defg-hij' : undefined};
  } } };

  // ----- Cache -----
  const cache = new Map();
  const ctx = {
    console: { log: (...a) => logs.push(['log', a.join(' ')]), warn: (...a) => logs.push(['warn', a.join(' ')]), error: (...a) => logs.push(['error', a.join(' ')]) },
    Date: FakeDate,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss, flush: () => {},
      openById: id => { if (!books[id]) throw new Error('Unexpected error while getting the method or property openById on object SpreadsheetApp.'); return books[id]; },
      BorderStyle: { SOLID: 'SOLID' },
      // opts.ui: run menu functions that show alerts (alerts are collected); otherwise like a web app, where there is no UI.
      getUi: () => { if (!opts.ui) throw new Error('No UI in a web app'); return { alert: (...a) => { alerts.push(a.join(' ')); return 'OK'; }, Button: {OK: 'OK', YES: 'YES', CANCEL: 'CANCEL'}, ButtonSet: {OK_CANCEL: 1, YES_NO: 2},
        prompt: (...a) => { alerts.push('PROMPT ' + a.join(' ')); const ans = prompts.shift() || {button: 'CANCEL', text: ''}; return {getSelectedButton: () => ans.button, getResponseText: () => ans.text}; },
        createMenu: name => { const m = {name, items: [], addItem: (l, f) => { m.items.push([l, f]); return m; }, addSeparator: () => m, addToUi: () => { menus.push(m); } }; return m; },
        showModalDialog: (html, title) => { dialogs.push({html, title}); } }; },
      newDataValidation: () => { const v = { requireValueInList: () => v, requireDate: () => v, setHelpText: () => v, setAllowInvalid: () => v, build: () => ({}) }; return v; }
    },
    Charts: { ChartType: { BAR: 'BAR', COLUMN: 'COLUMN', PIE: 'PIE', LINE: 'LINE' } },
    LanguageApp: { translate: (text, from, to) => { translations.push({text, from, to}); if (ctx.__translateFail) throw new Error('Translate failed'); return '[' + to + '] ' + text; } },
    Utilities: { formatDate, base64Encode: bytes => Buffer.from(bytes).toString('base64'), newBlob: (data, type, name) => ({ data, type, name, getDataAsString: () => data, getName: () => name }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.has(k) ? cache.get(k) : null, put: (k, v) => { cache.set(k, v); }, remove: k => cache.delete(k) }) },
    LockService: { getScriptLock: () => ({ waitLock: () => { if (ctx.__lockBusy) throw new Error('Lock timeout'); }, tryLock: () => !ctx.__lockBusy, releaseLock: () => {} }) },
    MailApp: { sendEmail: (to, subject, body, o) => { if (ctx.__mailFail) throw new Error('Mail quota'); mails.push({to, subject, body, opts: o || {}}); }, getRemainingDailyQuota: () => ctx.__quota === undefined ? 100 : ctx.__quota - mails.length },
    GmailApp: { sendEmail: (to, subject, body, o) => { if (ctx.__mailFail) throw new Error('Mail quota'); mails.push({to, subject, body, opts: o || {}, via: 'GmailApp'}); },
      search: q => { if (ctx.__gmailFail) throw new Error('No Gmail access'); searches.push(q); return inbox.map(m => ({ getMessages: () => [{ getFrom: () => m.from }] })); } },
    CalendarApp: { getDefaultCalendar: () => calendar, getCalendarById: id => id === 'missing' ? null : calendar },
    Session: { getScriptTimeZone: () => opts.scriptTz || SS_TZ, getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }), getActiveUser: () => ({ getEmail: () => ctx.__activeUser === undefined ? 'owner@example.com' : ctx.__activeUser }) },
    ContentService: { MimeType: { JSON: 'application/json', JAVASCRIPT: 'application/javascript' }, createTextOutput: s => { const o = { content: s, mime: 'text/plain', setMimeType: m => { o.mime = m; return o; } }; return o; } },
    HtmlService: { createHtmlOutput: h => { const o = { html: h, setTitle: () => o, setWidth: () => o, setHeight: () => o }; return o; },
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createTemplateFromFile: name => { const src = fs.readFileSync(path.join(opts.htmlDir, name + '.html'), 'utf8'); const t = {
        evaluate: () => { const html = src.replace(/<\?(!?)=\s*([\w.]+)\s*\?>/g, (m, raw, k) => { const v = String(t[k]); return raw ? v : v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); });
          const o = { html, title: '', setTitle: x => { o.title = x; return o; }, addMetaTag: () => o, setXFrameOptionsMode: () => o }; return o; } }; return t; } },
    PropertiesService: { getDocumentProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => { props.set(k, String(v)); } }),
      getScriptProperties: () => ({ getProperty: k => props.has('script:' + k) ? props.get('script:' + k) : null, setProperty: (k, v) => { props.set('script:' + k, String(v)); } }) },
    ScriptApp: { getService: () => ({ getUrl: () => opts.execUrl || 'https://script.google.com/macros/s/TEST/exec' }), getProjectTriggers: () => triggers.slice(), deleteTrigger: t => { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); },
      newTrigger: fn => { const b = { forSpreadsheet: () => b, onOpen: () => { b.kind = 'onOpen'; return b; }, onEdit: () => { b.kind = 'onEdit'; return b; }, timeBased: () => { b.kind = "time"; return b; }, everyDays: () => b, everyHours: h => { b.hours = h; return b; }, everyMinutes: () => b, atHour: () => b, onWeekDay: () => b, nearMinute: () => b, inTimezone: () => b, onMonthDay: () => b,
        create: () => { const uid = 'trig-' + (triggers.length + 1) + '-' + Math.random().toString(36).slice(2, 8); const t = {fn, kind: b.kind || 'time', uid, getHandlerFunction: () => fn, getUniqueId: () => uid}; triggers.push(t); return t; } }; return b; },
      WeekDay: {MONDAY: 'MONDAY', TUESDAY: 'TUESDAY', WEDNESDAY: 'WEDNESDAY', THURSDAY: 'THURSDAY', FRIDAY: 'FRIDAY', SATURDAY: 'SATURDAY', SUNDAY: 'SUNDAY'} }
  };
  if (opts.advancedCalendar) ctx.Calendar = advancedCalendar;
  vm.createContext(ctx);
  // opts.code: the script files to load, in order (like the files of one Apps Script project). Default: the booking Code.gs.
  // Each run starts fresh, like Apps Script: in-memory caches are cleared.
  const fresh = () => vm.runInContext("if (typeof SETTINGS_MEMO_ !== 'undefined') SETTINGS_MEMO_.data = null; if (typeof LEADS_BOOK_MEMO_ !== 'undefined') { LEADS_BOOK_MEMO_.opened = false; LEADS_BOOK_MEMO_.book = null; }", ctx);
  (opts.code || [BOOKING_CODE]).forEach(f => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, {filename: path.basename(f)}));

  const sim = {
    ctx, mails, events, logs, sheets, ss, alerts, prompts, menus, dialogs, triggers, searches, inbox, props, translations,
    setNow: t => { nowMs = new RealDate(t).getTime(); },
    advance: ms => { nowMs += ms; },
    now: () => nowMs,
    run: (fn, ...a) => { fresh(); return ctx[fn](...a); },
    get: params => { fresh(); const out = ctx.doGet({parameter: params || {}}); if (out.content === undefined) return out; const m = /^([\w$]+)\(([\s\S]*)\)$/.exec(out.content); return JSON.parse(m ? m[2] : out.content); },
    post: data => (fresh(), JSON.parse(ctx.doPost({postData: {contents: JSON.stringify(data)}}).content)),
    // Answer a web request the way the deployed web app would (for Playwright routes).
    handle: (url, method, body) => {
      fresh();   // every web request is a new run, as on Google
      const u = new URL(url);
      if (method === 'POST') return ctx.doPost({postData: {contents: body || ''}}).content;
      const p = {}; u.searchParams.forEach((v, k) => { p[k] = v; });
      const out = ctx.doGet({parameter: p});
      return out.content !== undefined ? out.content : out.html;
    },
    sheet: n => ss.getSheetByName(n), books,
    page: params => { fresh(); return ctx.doGet({parameter: params || {}}); },
    rows: n => { const s = ss.getSheetByName(n); return s ? s.data.slice(0, s.getLastRow()) : []; },
    setSetting: (name, value) => {
      const s = ss.getSheetByName('Settings');
      const row = s.data.find(r => r && String(r[0]).toLowerCase() === name.toLowerCase());
      if (!row) throw new Error('no setting ' + name);
      row[1] = value;
      cache.clear();
    },
    addEvent: e => events.push(Object.assign({id: 'own' + (events.length + 1)}, e)),
    calendarDown: v => { calFail = v; },
    clearCache: () => cache.clear(),
    FakeDate, formatDate
  };
  return sim;
}

module.exports = { create };
