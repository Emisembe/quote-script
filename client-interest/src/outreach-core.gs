// ── WHO MAY USE IT ──────────────────────────────────────────

// Your website form is a public web app of this same script, and any page of
// a script can call its functions. So every Outreach function the window or
// the menu uses first checks that the person is signed in as you (or as an
// editor of this Sheet). A website visitor is never signed in here.
// True when Google's timer started the run: its event names one of this
// project's triggers, which a visitor of the form page cannot know.
function outFromTrigger_(e) {
  if (!e || !e.triggerUid) return false;
  try { return ScriptApp.getProjectTriggers().some(function(t) { return String(t.getUniqueId()) === String(e.triggerUid); }); } catch (x) { return false; }
}

function outGuard_() {
  let me = '';
  try { me = outNormEmail_(Session.getActiveUser().getEmail()); } catch (e) { me = ''; }
  if (me && me === outOwnerEmail_()) return;
  if (me) {
    try {
      const eds = SpreadsheetApp.getActiveSpreadsheet().getEditors().map(function(u) { return outNormEmail_(u.getEmail()); });
      if (eds.indexOf(me) !== -1) return;
    } catch (e) { /* fall through */ }
  }
  throw new Error('EFIC Outreach can only be used from the Sheet, by its owner or an editor.');
}


// ── LANGUAGES ───────────────────────────────────────────────

// Code → name. The first five are your form's languages. Any of these can be
// typed in the Contacts "Language" column as a code (fr) or a name (French,
// Français). Translation uses Google Translate, built into Apps Script.
const OUT_LANGS = [
  ['EN', 'English', 'english'], ['FR', 'Français', 'french francais'], ['DE', 'Deutsch', 'german'],
  ['SW', 'Kiswahili', 'swahili'], ['AR', 'العربية', 'arabic'], ['ES', 'Español', 'spanish espanol'],
  ['PT', 'Português', 'portuguese portugues'], ['IT', 'Italiano', 'italian'], ['NL', 'Nederlands', 'dutch'],
  ['ZH', '中文', 'chinese mandarin'], ['HI', 'हिन्दी', 'hindi'], ['AM', 'አማርኛ', 'amharic'],
  ['SO', 'Soomaali', 'somali'], ['RW', 'Kinyarwanda', 'kinyarwanda rwanda'], ['LG', 'Luganda', 'luganda ganda'],
  ['ZU', 'isiZulu', 'zulu'], ['YO', 'Yorùbá', 'yoruba'], ['HA', 'Hausa', 'hausa'], ['IG', 'Igbo', 'igbo'],
  ['TR', 'Türkçe', 'turkish'], ['RU', 'Русский', 'russian'], ['PL', 'Polski', 'polish']
];
const OUT_RTL = { AR: true };

// Footer and reminder words, ready-made for the most used languages. Any
// other language gets them from Google Translate once (then cached).
const OUT_WORDS = {
  EN: { why: 'You are getting this email because you contacted {org} or we know each other.', stop: 'Prefer not to get these emails?',
        link: 'Unsubscribe', after: 'and we will take you off the list.', there: 'there', reminder: 'Payment reminder',
        invoice: 'Invoice', amount: 'Amount', issued: 'Issued', days: 'Days open', watch: 'Watch the video' },
  FR: { why: 'Vous recevez cet e-mail parce que vous avez contacté {org} ou parce que nous nous connaissons.', stop: 'Vous ne souhaitez plus recevoir ces e-mails ?',
        link: 'Se désabonner', after: 'et nous vous retirerons de la liste.', there: 'à vous', reminder: 'Rappel de paiement',
        invoice: 'Facture', amount: 'Montant', issued: 'Émise le', days: 'Jours ouverts', watch: 'Regarder la vidéo' },
  DE: { why: 'Sie erhalten diese E-Mail, weil Sie {org} kontaktiert haben oder wir uns kennen.', stop: 'Sie möchten diese E-Mails nicht mehr erhalten?',
        link: 'Abmelden', after: 'und wir nehmen Sie von der Liste.', there: 'zusammen', reminder: 'Zahlungserinnerung',
        invoice: 'Rechnung', amount: 'Betrag', issued: 'Ausgestellt am', days: 'Tage offen', watch: 'Video ansehen' },
  SW: { why: 'Unapokea barua pepe hii kwa sababu uliwasiliana na {org} au tunafahamiana.', stop: 'Hutaki kupokea barua pepe hizi tena?',
        link: 'Jiondoe', after: 'na tutakuondoa kwenye orodha.', there: 'rafiki', reminder: 'Kikumbusho cha malipo',
        invoice: 'Ankara', amount: 'Kiasi', issued: 'Tarehe ya ankara', days: 'Siku zilizopita', watch: 'Tazama video' },
  AR: { why: 'تصلك هذه الرسالة لأنك تواصلت مع {org} أو لأننا نعرف بعضنا.', stop: 'لا ترغب في تلقي هذه الرسائل؟',
        link: 'إلغاء الاشتراك', after: 'وسنحذفك من القائمة.', there: 'صديقنا العزيز', reminder: 'تذكير بالدفع',
        invoice: 'الفاتورة', amount: 'المبلغ', issued: 'تاريخ الإصدار', days: 'أيام مفتوحة', watch: 'شاهد الفيديو' },
  ES: { why: 'Recibes este correo porque contactaste con {org} o porque nos conocemos.', stop: '¿Prefieres no recibir estos correos?',
        link: 'Darte de baja', after: 'y te quitaremos de la lista.', there: 'a todos', reminder: 'Recordatorio de pago',
        invoice: 'Factura', amount: 'Importe', issued: 'Emitida el', days: 'Días abierta', watch: 'Ver el vídeo' },
  PT: { why: 'Você recebe este e-mail porque entrou em contato com {org} ou porque nos conhecemos.', stop: 'Prefere não receber estes e-mails?',
        link: 'Cancelar inscrição', after: 'e retiraremos você da lista.', there: 'a todos', reminder: 'Lembrete de pagamento',
        invoice: 'Fatura', amount: 'Valor', issued: 'Emitida em', days: 'Dias em aberto', watch: 'Assistir ao vídeo' }
};

function outLangCode_(v) {
  const t = String(v || '').trim().toLowerCase();
  if (!t) return '';
  for (let i = 0; i < OUT_LANGS.length; i++) {
    const L = OUT_LANGS[i];
    if (t === L[0].toLowerCase() || t === L[1].toLowerCase() || (' ' + L[2] + ' ').indexOf(' ' + t + ' ') !== -1) return L[0];
  }
  return '';
}
function outLangName_(code) {
  const L = OUT_LANGS.filter(function(x) { return x[0] === code; })[0];
  return L ? L[1] : code;
}

function outWords_(lang) {
  if (OUT_WORDS[lang]) return OUT_WORDS[lang];
  const cache = CacheService.getScriptCache();
  const key = 'outWords-' + lang;
  const hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* fall through */ } }
  const en = OUT_WORDS.EN, out = {};
  try {
    Object.keys(en).forEach(function(k) {
      out[k] = LanguageApp.translate(en[k].replace('{org}', 'QQORGQQ'), 'en', lang.toLowerCase()).replace(/Q\s*Q\s*O\s*R\s*G\s*Q\s*Q/i, '{org}');
    });
    cache.put(key, JSON.stringify(out), 21600);
    return out;
  } catch (e) {
    return en;
  }
}

// Google Translate with your tokens kept as they are ({{FirstName}} etc.).
function outTranslateText_(text, from, to) {
  const toks = [];
  const masked = String(text || '').replace(/\{\{[^{}]+\}\}/g, function(m) { toks.push(m); return 'QQ' + (toks.length - 1) + 'QQ'; });
  if (!masked.trim()) return '';
  const out = LanguageApp.translate(masked, from.toLowerCase(), to.toLowerCase());
  return out.replace(/Q\s*Q\s*(\d+)\s*Q\s*Q/gi, function(m, n) { return toks[+n] || ''; });
}


// ── SAVED DRAFT AND RUNNING BATCH  (hidden "_Outreach" tab) ─

function outStoreSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('_Outreach');
  if (!sh) {
    sh = ss.insertSheet('_Outreach');
    sh.getRange(1, 1, 1, 2).setValues([['Key', 'Value (used by Outreach.gs, do not edit)']]);
    sh.hideSheet();
  }
  return sh;
}
function outStoreGet_(key) {
  const sh = outStoreSheet_();
  const last = sh.getLastRow();
  if (last < 2) return null;
  const rows = sh.getRange(2, 1, last - 1, 6).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][0] === key) {
      const json = rows[i].slice(1).join('');
      if (!json) return null;
      try { return JSON.parse(json); } catch (e) { return null; }
    }
  }
  return null;
}
function outStoreSet_(key, obj) {
  const sh = outStoreSheet_();
  const json = obj === null || obj === undefined ? '' : JSON.stringify(obj);
  const parts = [];
  for (let i = 0; i < 5; i++) parts.push(json.slice(i * 45000, (i + 1) * 45000));   // a cell holds 50,000 characters
  const last = sh.getLastRow();
  const keys = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function(r) { return r[0]; }) : [];
  const at = keys.indexOf(key);
  const row = at === -1 ? Math.max(last, 1) + 1 : at + 2;
  sh.getRange(row, 1, 1, 6).setNumberFormat('@').setValues([[key].concat(parts)]);
}


// ── TOKENS  ({{Any Column}} from the person's row) ─────────

function outTokenKey_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g, ''); }

function outCellText_(v, tz) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'dd MMM yyyy');
  return String(v).trim();
}

function outHeaders_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastColumn() < 1) return [];
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function(h) { return String(h).trim(); });
}

function outAllRows_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), 1)).getValues();
}

const OUT_INVOICE_TOKENS = ['Invoice Box', 'Invoice Number', 'Amount', 'Currency', 'Date Issued', 'Days Since Invoice', 'Invoice Status'];
const OUT_BOX_RE = /\{\{\s*invoice\s*box\s*\}\}/gi;
const OUT_BRAND_TOKENS   = ['OrgName', 'Website', 'Phone Number', 'Support Email'];
const OUT_NAME_TOKENS    = ['FirstName', 'Name'];

// Newest "Active" (unpaid) invoice per Client Number, from your Invoice Log.
// Set an invoice's Status to "Paid" there and it gets no more reminders.
function outOpenInvoices_(tz) {
  const map = {};
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  outAllRows_(typeof SHEET_INVOICE_LOG !== 'undefined' ? SHEET_INVOICE_LOG : 'Invoice Log').forEach(function(r) {
    if (String(r[6]).trim() !== 'Active') return;
    const client = String(r[1]).trim();
    if (!client) return;
    const issued = outDay_(r[5], tz);
    const amt = Number(r[3]);
    map[client] = {
      'Invoice Number': String(r[0]).trim(),
      'Amount': isNaN(amt) || r[3] === '' ? String(r[3]) : amt.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
      'Currency': String(r[4]).trim(),
      'Date Issued': outCellText_(r[5], tz),
      'Days Since Invoice': issued ? String(Math.max(0, outDaysBetween_(issued, today))) : '',
      'Invoice Status': 'Active'
    };
  });
  return map;
}

function outTokenMap_(headers, row, tz, extra) {
  const map = {};
  headers.forEach(function(h, i) { if (h) map[outTokenKey_(h)] = outCellText_(row[i], tz); });
  if (extra) Object.keys(extra).forEach(function(k) { map[outTokenKey_(k)] = extra[k]; });
  return map;
}

function outBrandTokens_(brand) {
  return { orgname: brand.orgName || '', website: brand.website || '', phonenumber: brand.phone || '', supportemail: brand.supportEmail || '' };
}

function outFill_(s, person, words, brand) {
  const name  = person && person.name ? person.name : '';
  const first = name ? name.split(/\s+/)[0] : words.there;
  const tokens = person && person.tokens ? person.tokens : {};
  const bt = outBrandTokens_(brand);
  return String(s || '').replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function(m, raw) {
    const k = outTokenKey_(raw);
    if (k === 'firstname') return first;
    if (k === 'name' || k === 'fullname') return name || words.there;
    if (Object.prototype.hasOwnProperty.call(tokens, k)) return tokens[k];
    if (Object.prototype.hasOwnProperty.call(bt, k)) return bt[k];
    return '';
  });
}

function outTokensUsed_(d) {
  const set = {};
  Object.keys(d.versions).forEach(function(l) {
    const v = d.versions[l];
    [v.subject, v.body, v.btnText, v.headline].join('\n').replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function(m, raw) { set[raw.trim()] = true; return m; });
  });
  return Object.keys(set);
}

function outKnownTokens_() {
  const lead = outHeaders_(SHEET_SUBMISSIONS).filter(Boolean);
  const contact = outHeaders_(OUT_TAB_CONTACTS).filter(Boolean);
  const charts = OUT_CHARTS.filter(function(c) { return !!outFindChart_(c[0]); }).map(function(c) { return 'Chart: ' + c[0]; });
  return { names: OUT_NAME_TOKENS, lead: lead, contact: contact, invoice: OUT_INVOICE_TOKENS, brand: OUT_BRAND_TOKENS, charts: charts };
}


// ── DASHBOARD CHARTS IN AN EMAIL  ({{Chart: Pipeline}}) ─────

// Name in the token → the chart's titles on the Dashboard tab (new, then older).
const OUT_CHARTS = [
  ['Weekly',         ['New leads per week (last 16 weeks)', 'Submissions Per Week (KW)']],
  ['Daily',          ['New leads per day (last 30 days)', 'Leads Per Day — Last 30 Days']],
  ['Pipeline',       ['Active leads by pipeline stage', 'Pipeline Stage']],
  ['Status',         ['All leads by status', 'Status Overview']],
  ['Services',       ['Services leads asked about', 'Services of Interest']],
  ['Sources',        ['How leads found EFIC', 'Lead Source']],
  ['Countries',      ['Leads by country (top 10)', 'Top 10 Countries']],
  ['Contact Method', ['How leads want to be contacted', 'Preferred Communication']],
  ['Languages',      ['Language leads used on the form', 'Form Language Used']]
];
const OUT_CHART_RE = /\{\{\s*chart\s*:\s*([^{}]+?)\s*\}\}/gi;

function outChartSpec_(name) {
  const k = outTokenKey_(name);
  return OUT_CHARTS.filter(function(c) { return outTokenKey_(c[0]) === k; })[0] || null;
}
function outFindChart_(name) {
  const spec = outChartSpec_(name);
  const dash = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(typeof SHEET_DASHBOARD !== 'undefined' ? SHEET_DASHBOARD : 'Dashboard');
  if (!spec || !dash) return null;
  let charts = [];
  try { charts = dash.getCharts(); } catch (e) { return null; }
  for (let t = 0; t < spec[1].length; t++) {
    for (let i = 0; i < charts.length; i++) {
      try { if (charts[i].getOptions().get('title') === spec[1][t]) return charts[i]; } catch (e) { /* skip */ }
    }
  }
  return null;
}

// The charts this draft uses, as pictures. how = 'data' (preview: picture
// inside the page) or 'cid' (sending: picture attached inside the email).
function outChartsFor_(d, how) {
  const used = {};
  Object.keys(d.versions).forEach(function(l) {
    String(d.versions[l].body || '').replace(OUT_CHART_RE, function(m, name) { const sp = outChartSpec_(name); if (sp) used[sp[0]] = true; return m; });
  });
  const out = { byKey: {}, inline: {} };
  Object.keys(used).forEach(function(name, i) {
    const chart = outFindChart_(name);
    if (!chart) return;
    let blob;
    try { blob = chart.getAs('image/png'); } catch (e) { return; }
    const cid = 'chart' + (i + 1);
    blob.setName(cid + '.png');
    out.byKey[outTokenKey_(name)] = {
      title: String(chart.getOptions().get('title') || outChartSpec_(name)[1][0]),
      src: how === 'data' ? 'data:image/png;base64,' + Utilities.base64Encode(blob.getBytes()) : 'cid:' + cid
    };
    out.inline[cid] = blob;
  });
  return out;
}


// ── WHO GETS THE EMAIL ──────────────────────────────────────

// d: the cleaned draft. Returns everyone who would get it, once each (by
// email address), each with their language and their own tokens.
function outAudience_(d) {
  const tz = outTz_();
  const blocked = outBlockedSet_();
  const seen = {}, list = [];
  const skipped = { noConsent: 0, notOk: 0, unsubscribed: 0, badEmail: 0, duplicate: 0, noInvoice: 0 };
  const firstStage = outList_('Pipeline Stages', DEFAULT_PIPELINE_STAGES)[0] || '';
  const payment = d.type === 'payment';
  const invoices = payment ? outOpenInvoices_(tz) : null;

  // A payment reminder is about a bill, not advertising: it goes to every
  // client with an open invoice, also if they unsubscribed from newsletters.
  function take(p, consentOk) {
    if (!outValidEmail_(p.email)) { skipped.badEmail++; return; }
    if (!consentOk && !payment)   { if (p.from === 'Lead') skipped.noConsent++; else skipped.notOk++; return; }
    if (blocked[p.email] && !payment) { skipped.unsubscribed++; return; }
    if (seen[p.email])            { skipped.duplicate++; return; }
    seen[p.email] = true;
    list.push(p);
  }

  if (d.leads || payment) {
    const hdrs = outHeaders_(SHEET_SUBMISSIONS);
    outAllRows_(SHEET_SUBMISSIONS).forEach(function(r, i) {
      const stage  = String(r[17] || '').trim() || firstStage;
      const status = String(r[18] || '').trim() || 'New';
      if (d.stages.indexOf(stage) === -1 || d.statuses.indexOf(status) === -1) return;   // not chosen
      let inv = null;
      if (payment) {
        inv = invoices[String(r[0]).trim()];
        if (!inv) { skipped.noInvoice++; return; }
      }
      take({ email: outNormEmail_(r[3]), name: String(r[2] || '').trim(), from: 'Lead', ref: String(r[0] || ''), row: i + 2,
             lang: outLangCode_(r[15]), tokens: outTokenMap_(hdrs, r, tz, inv) }, String(r[16]).trim() === 'Yes');
    });
  }
  if (d.contacts && !payment) {
    const hdrs = outHeaders_(OUT_TAB_CONTACTS);
    outAllRows_(OUT_TAB_CONTACTS).forEach(function(r, i) {
      if (!String(r[2]).trim() && !String(r[3]).trim()) return;                     // empty row
      const group = String(r[8] || '').trim() || '(no group)';
      if (d.groups.indexOf(group) === -1) return;                                    // not chosen
      take({ email: outNormEmail_(r[3]), name: String(r[2] || '').trim(), from: 'Contact', ref: String(r[0] || ''), row: i + 2,
             lang: outLangCode_(r[14]), tokens: outTokenMap_(hdrs, r, tz) }, String(r[9]).trim() === 'Yes');
    });
  }
  return { list: list, skipped: skipped };
}

function outSentSet_(campaign) {
  const set = {};
  const name = String(campaign || '').trim().toLowerCase();
  outRows_(OUT_TAB_LOG, 7).forEach(function(r) {
    if (String(r[1]).trim().toLowerCase() === name && String(r[6]) === 'Sent') set[outNormEmail_(r[2])] = true;
  });
  return set;
}

function outQuotaLeft_() {
  return Math.max(0, MailApp.getRemainingDailyQuota() - OUT_RESERVED_DAILY);
}


// ── THE DRAFT ───────────────────────────────────────────────

function outCleanDraft_(d) {
  d = d || {};
  const versions = {};
  const src = d.versions || {};
  if (!d.versions && (d.subject || d.body)) src.EN = { subject: d.subject, body: d.body, btnText: d.btnText };   // older saved draft
  Object.keys(src).slice(0, 25).forEach(function(k) {
    const code = outLangCode_(k);
    const v = src[k] || {};
    if (!code) return;
    const c = { subject: outClean_(v.subject, 150), body: outClean_(v.body, 10000), btnText: outClean_(v.btnText, 40), headline: outClean_(v.headline, 120) };
    if (c.subject || c.body || c.btnText || c.headline) versions[code] = c;
  });
  const main = outLangCode_(d.main) || 'EN';
  const type = ['news', 'video', 'payment'].indexOf(d.type) !== -1 ? d.type : 'news';
  return {
    type: type,
    campaign: outClean_(d.campaign, 80),
    main: main,
    versions: versions,
    btnUrl:   outClean_(d.btnUrl, 500),
    videoUrl: outClean_(d.videoUrl, 500),
    imageUrl: outClean_(d.imageUrl, 500),
    startAt:  outClean_(d.startAt, 20),
    leads:    !!d.leads,
    contacts: !!d.contacts,
    stages:   (d.stages   || []).slice(0, 30).map(function(s) { return outClean_(s, 80); }),
    statuses: (d.statuses || []).slice(0, 30).map(function(s) { return outClean_(s, 80); }),
    groups:   (d.groups   || []).slice(0, 50).map(function(s) { return outClean_(s, 80); })
  };
}

function outHasVersion_(d, lang) {
  const v = d.versions[lang];
  return !!(v && v.subject && v.body);
}
// The language this person's email is written in: theirs if you wrote it, else your main one.
function outLangFor_(d, person) {
  const l = person && person.lang;
  return l && outHasVersion_(d, l) ? l : d.main;
}

function outUrlOk_(u) { return /^https:\/\/[^\s"'<>]+$/i.test(u || ''); }

function outYouTubeId_(u) {
  const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

function outCheckDraft_(d) {
  if (!d.campaign) return 'Give this email a campaign name first.';
  if (!outHasVersion_(d, d.main)) return 'Write a subject and a message in your main language (' + outLangName_(d.main) + ') first.';
  if (d.type !== 'payment' && !d.leads && !d.contacts) return 'Choose who gets the email first.';
  if (d.btnUrl && !outUrlOk_(d.btnUrl)) return 'The button link must start with https://';
  if (d.type === 'video' && !outUrlOk_(d.videoUrl)) return 'Paste the video link (YouTube, Vimeo, Google Drive ...). It must start with https://';
  if (d.imageUrl && !outUrlOk_(d.imageUrl)) return 'The picture link must start with https://';
  return '';
}


// ── THE EMAIL ───────────────────────────────────────────────

// Plain text → email HTML. A blank line starts a new paragraph, lines that
// start with "- " become a bullet list, and web links become clickable.
function outTextToHtml_(text) {
  const linkify = function(s) {
    return s.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g,
      '<a href="$1" style="color:' + OUT_NAVY + ';font-weight:bold;">$1</a>');
  };
  return String(text).replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(function(block) {
    const lines = block.split('\n').filter(function(l) { return l.trim(); });
    if (!lines.length) return '';
    if (lines.every(function(l) { return /^\s*[-*]\s+/.test(l); })) {
      return '<ul style="margin:0 0 16px;padding-left:22px;padding-right:22px;">' + lines.map(function(l) {
        return '<li style="margin:0 0 6px;">' + linkify(outEsc_(l.replace(/^\s*[-*]\s+/, ''))) + '</li>';
      }).join('') + '</ul>';
    }
    return '<p style="margin:0 0 16px;">' + lines.map(function(l) { return linkify(outEsc_(l)); }).join('<br>') + '</p>';
  }).join('');
}

function outButton_(text, url) {
  return '<div style="text-align:center;margin:26px 0 10px;"><a href="' + outEsc_(url) + '" style="display:inline-block;background:' + OUT_GOLD +
    ';color:' + OUT_NAVY + ';padding:13px 28px;border-radius:4px;font-weight:bold;font-size:15px;text-decoration:none;">' + outEsc_(text) + '</a></div>';
}

function outRenderEmail_(d, person, brand, charts) {
  const lang  = outLangFor_(d, person);
  const v     = d.versions[lang] || { subject: '', body: '', btnText: '', headline: '' };
  const words = outWords_(lang);
  const fill  = function(s) { return outFill_(s, person, words, brand); };
  const rtl   = !!OUT_RTL[lang];
  const parts = [];

  if (d.type === 'payment') {
    // Brand rule: no red. A calm reminder banner: off-white, dark-gold edge, navy "!" disc.
    parts.push('<div style="background:' + OUT_OFFWHITE + ';border-' + (rtl ? 'right' : 'left') + ':4px solid #C9924A;padding:16px 22px;margin:0 0 22px;">' +
      '<div style="display:inline-block;width:30px;height:30px;border-radius:50%;background:' + OUT_NAVY + ';color:#fff;text-align:center;line-height:30px;font-weight:bold;font-size:17px;vertical-align:middle;">!</div>' +
      '<span style="font-size:19px;font-weight:bold;color:' + OUT_NAVY + ';vertical-align:middle;padding:0 10px;">' + outEsc_(words.reminder) + '</span></div>');
  }
  if (v.headline) parts.push('<h2 style="font-size:21px;line-height:1.3;color:' + OUT_NAVY + ';margin:0 0 16px;">' + outEsc_(fill(v.headline)) + '</h2>');
  if (d.type === 'news' && outUrlOk_(d.imageUrl)) {
    parts.push('<img src="' + outEsc_(d.imageUrl) + '" alt="" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;margin:0 0 20px;">');
  }
  if (d.type === 'video' && outUrlOk_(d.videoUrl)) {
    const yt = outYouTubeId_(d.videoUrl);
    const thumb = yt ? 'https://img.youtube.com/vi/' + yt + '/hqdefault.jpg' : (outUrlOk_(d.imageUrl) ? d.imageUrl : '');
    if (thumb) {
      parts.push('<a href="' + outEsc_(d.videoUrl) + '" style="display:block;text-decoration:none;margin:0 0 6px;">' +
        '<img src="' + outEsc_(thumb) + '" alt="' + outEsc_(words.watch) + '" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;"></a>');
    }
  }
  let box = '';
  if (d.type === 'payment' && person && person.tokens && person.tokens.invoicenumber) {
    const t = person.tokens;
    const cell = 'padding:9px 12px;border-bottom:1px solid #ECECEE;';
    const row = function(label, value) {
      return '<tr><td style="' + cell + 'font-weight:bold;color:' + OUT_NAVY + ';width:40%;background:#F7F9FB;">' + outEsc_(label) + '</td>' +
        '<td style="' + cell + 'color:#2D3748;">' + outEsc_(value) + '</td></tr>';
    };
    box = '<table style="width:100%;border-collapse:collapse;margin:4px 0 20px;font-size:14px;">' +
      row(words.invoice, t.invoicenumber) + row(words.amount, (t.currency ? t.currency + ' ' : '') + t.amount) +
      row(words.issued, t.dateissued) + (t.dayssinceinvoice ? row(words.days, t.dayssinceinvoice) : '') + '</table>';
  }
  // {{Invoice Box}} in the message puts the box there; without it, the box goes under the message.
  const marked = String(v.body || '').replace(OUT_BOX_RE, '\n\nQQINVOICEBOXQQ\n\n')
    .replace(OUT_CHART_RE, function(m, name) { return '\n\nQQCHART' + outTokenKey_(name) + 'QQ\n\n'; });
  let bodyHtml = outTextToHtml_(fill(marked));
  const hasBox = bodyHtml.indexOf('QQINVOICEBOXQQ') !== -1;
  bodyHtml = bodyHtml.replace(/<p style="margin:0 0 16px;">QQINVOICEBOXQQ<\/p>/g, box).replace(/QQINVOICEBOXQQ/g, '');
  // {{Chart: ...}}: the Dashboard chart as a picture (600px wide, fits the email).
  const byKey = charts && charts.byKey ? charts.byKey : {};
  bodyHtml = bodyHtml.replace(/(?:<p style="margin:0 0 16px;">)?QQCHART([a-z0-9\u00c0-\uffff]+)QQ(?:<\/p>)?/g, function(m, key) {
    const c = byKey[key];
    return c ? '<div style="margin:6px 0 20px;"><img src="' + outEsc_(c.src) + '" alt="' + outEsc_(c.title) + '" width="536" ' +
      'style="display:block;width:100%;max-width:536px;height:auto;border:1px solid #ECECEE;"></div>' : '';
  });
  parts.push(bodyHtml);
  if (box && !hasBox) parts.push(box);
  if (d.type === 'video' && outUrlOk_(d.videoUrl)) parts.push(outButton_(fill(v.btnText) || ('\u25B6 ' + words.watch), d.videoUrl));
  else if (v.btnText && outUrlOk_(d.btnUrl)) parts.push(outButton_(fill(v.btnText), d.btnUrl));

  const unsubTo = outOwnerEmail_() || brand.supportEmail || '';
  const unsub = unsubTo
    ? '<a href="mailto:' + outEsc_(unsubTo) + '?subject=' + encodeURIComponent(OUT_UNSUB_SUBJECT) +
      '" style="color:' + OUT_GREY + ';text-decoration:underline;">' + outEsc_(words.link) + '</a>'
    : outEsc_(words.link);
  const optOut = d.type === 'payment' ? '' :
    '<div style="padding:14px 24px 18px;border-top:1px solid #ECECEE;font-size:11.5px;line-height:1.5;color:' + OUT_GREY + ';">' +
    outEsc_(words.why.replace('{org}', brand.orgName)) + ' ' + outEsc_(words.stop) + ' ' + unsub + ' ' + outEsc_(words.after) + '</div>';
  const dir = rtl ? ' dir="rtl"' : '';
  const inner = '<div' + dir + ' style="padding:28px 24px 20px;font-size:15px;line-height:1.6;color:#2D3748;text-align:' + (rtl ? 'right' : 'left') + ';">' +
    parts.join('') + '</div>' + (optOut ? '<div' + dir + '>' + optOut + '</div>' : '');
  return wrapEmail(inner, brand, 600);
}

function outSubjectFor_(d, person, brand) {
  const lang = outLangFor_(d, person);
  return outFill_(d.versions[lang].subject, person, outWords_(lang), brand);
}

function outPlainText_(d, person, brand) {
  const lang = outLangFor_(d, person);
  const v = d.versions[lang], w = outWords_(lang);
  const tk = person && person.tokens ? person.tokens : {};
  const boxText = tk.invoicenumber ? w.invoice + ': ' + tk.invoicenumber + '\n' + w.amount + ': ' + (tk.currency ? tk.currency + ' ' : '') + tk.amount + '\n' + w.issued + ': ' + tk.dateissued : '';
  let t = outFill_(String(v.body || '').replace(OUT_BOX_RE, boxText).replace(OUT_CHART_RE, function(m, name) {
    const sp = outChartSpec_(name); return sp ? '[Chart: ' + sp[0] + ']' : '';
  }), person, w, brand);
  if (d.type === 'video' && d.videoUrl) t += '\n\n' + (outFill_(v.btnText, person, w, brand) || w.watch) + ': ' + d.videoUrl;
  else if (v.btnText && d.btnUrl) t += '\n\n' + outFill_(v.btnText, person, w, brand) + ': ' + d.btnUrl;
  if (d.type !== 'payment') t += '\n\n--\n' + w.stop + ' ' + w.link + ': mailto:' + outOwnerEmail_() + '?subject=' + encodeURIComponent(OUT_UNSUB_SUBJECT);
  return t;
}


// ── CALLED FROM THE BATCH EMAIL WINDOW ─────────────────────

function outreachDialogData() {
  outGuard_();
  const stages   = outList_('Pipeline Stages', DEFAULT_PIPELINE_STAGES);
  const statuses = outList_('Status Options', DEFAULT_STATUS_OPTIONS);
  const groupCount = {}, langSeen = {};
  outAllRows_(OUT_TAB_CONTACTS).forEach(function(r) {
    if (!String(r[2]).trim() && !String(r[3]).trim()) return;
    const g = String(r[8] || '').trim() || '(no group)';
    groupCount[g] = (groupCount[g] || 0) + 1;
    const l = outLangCode_(r[14]); if (l) langSeen[l] = true;
  });
  outRows_(SHEET_SUBMISSIONS, 16).forEach(function(r) { const l = outLangCode_(r[15]); if (l) langSeen[l] = true; });
  let draft = outStoreGet_('draft');
  if (!draft) {   // a draft saved by the first version of Outreach.gs
    try { const old = PropertiesService.getDocumentProperties().getProperty('outreachDraft'); if (old) draft = JSON.parse(old); } catch (e) { /* none */ }
  }
  return {
    stages: stages,
    statuses: statuses,
    groups: Object.keys(groupCount).sort().map(function(g) { return { name: g, count: groupCount[g] }; }),
    langs: OUT_LANGS.map(function(L) { return { code: L[0], name: L[1] }; }),
    langsInUse: Object.keys(langSeen),
    tokens: outKnownTokens_(),
    draft: draft ? outCleanDraft_(draft) : null,
    owner: outOwnerEmail_(),
    testMode: getSettingValue('Test Mode Email Override'),
    quota: outQuotaLeft_(),
    suggested: 'Newsletter ' + Utilities.formatDate(new Date(), outTz_(), 'MMMM yyyy'),
    job: outJobStatus_()
  };
}

function outreachCount(draft) {
  outGuard_();
  const d = outCleanDraft_(draft);
  const aud = outAudience_(d);
  const sent = d.campaign ? outSentSet_(d.campaign) : {};
  const left = aud.list.filter(function(p) { return !sent[p.email]; });
  const byLang = {}, fallback = {};
  left.forEach(function(p) {
    const l = outLangFor_(d, p);
    byLang[l] = (byLang[l] || 0) + 1;
    if (p.lang && p.lang !== l) fallback[p.lang] = (fallback[p.lang] || 0) + 1;
  });
  const known = {};
  const k = outKnownTokens_();
  [].concat(k.names, k.lead, k.contact, k.invoice, k.brand, k.charts, ['Full Name', 'Phone']).forEach(function(t) { known[outTokenKey_(t)] = true; });
  return {
    ready: left.length,
    alreadySent: aud.list.length - left.length,
    leads: left.filter(function(p) { return p.from === 'Lead'; }).length,
    contacts: left.filter(function(p) { return p.from === 'Contact'; }).length,
    skipped: aud.skipped,
    quota: outQuotaLeft_(),
    byLang: byLang,
    fallback: fallback,
    unknownTokens: outTokensUsed_(d).filter(function(t) { return !known[outTokenKey_(t)]; }),
    job: outJobStatus_()
  };
}

function outSample_(d, lang) {
  const list = outAudience_(d).list;
  return list.filter(function(p) { return outLangFor_(d, p) === lang; })[0] ||
    { name: 'Jane Doe', lang: lang, tokens: { invoicenumber: 'INV-0001', amount: '1,250.00', currency: 'EUR', dateissued: '01 Dec 2026', dayssinceinvoice: '23' }, sample: true };
}

function outreachPreview(draft, lang) {
  outGuard_();
  const d = outCleanDraft_(draft);
  outStoreSet_('draft', d);
  lang = outLangCode_(lang) || d.main;
  if (!outHasVersion_(d, lang)) lang = d.main;
  if (!d.versions[lang]) return { subject: '', html: '', sampleName: '', lang: lang };
  const brand = getEmailBranding();
  const p = outSample_(d, lang);
  const person = Object.assign({}, p, { lang: lang });
  return {
    subject: outFill_(d.versions[lang].subject, person, outWords_(lang), brand),
    html: outRenderEmail_(d, person, brand, outChartsFor_(d, 'data')),
    sampleName: p.sample ? 'Jane Doe (example)' : (p.name || p.email),
    lang: lang
  };
}

function outreachTranslate(draft, from, to) {
  outGuard_();
  const d = outCleanDraft_(draft);
  from = outLangCode_(from) || d.main; to = outLangCode_(to);
  const v = d.versions[from];
  if (!to || !v) return { ok: false, msg: 'Write the ' + outLangName_(from) + ' version first.' };
  try {
    return { ok: true, subject: outTranslateText_(v.subject, from, to), body: outTranslateText_(v.body, from, to),
             btnText: outTranslateText_(v.btnText, from, to), headline: outTranslateText_(v.headline, from, to) };
  } catch (e) {
    return { ok: false, msg: 'Google Translate did not answer (' + e.message + '). Try again in a minute, or write it yourself.' };
  }
}

function outreachSendTest(draft, lang) {
  outGuard_();
  const d = outCleanDraft_(draft);
  lang = outLangCode_(lang) || d.main;
  if (!outHasVersion_(d, lang)) lang = d.main;
  if (!outHasVersion_(d, lang)) return { ok: false, msg: 'Write a subject and a message first.' };
  const to = getSettingValue('Test Mode Email Override') || outOwnerEmail_();
  if (!to) return { ok: false, msg: 'No address found to send the test to.' };
  const brand = getEmailBranding();
  const person = Object.assign({}, outSample_(d, lang), { lang: lang });
  const charts = outChartsFor_(d, 'cid');
  const opts = { htmlBody: outRenderEmail_(d, person, brand, charts), name: brand.orgName };
  if (Object.keys(charts.inline).length) opts.inlineImages = charts.inline;
  GmailApp.sendEmail(to, '[TEST] ' + outSubjectFor_(d, person, brand), outPlainText_(d, person, brand), opts);
  setupOutreachTabsQuiet_();
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_LOG)
    .appendRow([new Date(), d.campaign, to, person.name, 'Test', '', 'Test', 'Test copy, ' + lang]);
  return { ok: true, msg: 'Test (' + outLangName_(lang) + ') sent to ' + to + '. Check your inbox.' };
}

// Send: starts the batch (now, or at the time you chose). If Gmail's daily
// limit stops it, it carries on by itself later, and emails you about it.
function outreachSend(draft) {
  outGuard_();
  const d = outCleanDraft_(draft);
  const problem = outCheckDraft_(d);
  if (problem) return { ok: false, msg: problem };
  outStoreSet_('draft', d);
  const testMode = !!getSettingValue('Test Mode Email Override');
  const job = outStoreGet_('job');
  if (job && String(job.campaign).toLowerCase() !== d.campaign.toLowerCase()) {
    return { ok: false, msg: 'Another batch is still going ("' + job.campaign + '"). Wait until it has finished, or click "Stop the running batch" first.' };
  }
  let startAt = 0;
  if (d.startAt) {
    const m = d.startAt.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
    if (!m) return { ok: false, msg: 'Choose a start date and time, or "Now".' };
    startAt = outLocalTime_(+m[1], +m[2], +m[3], +m[4], +m[5]);
  }
  const newJob = { campaign: d.campaign, draft: d, createdAt: Date.now(), startAt: startAt, pausedNotified: false, notified: 0 };
  if (!testMode && startAt > Date.now() + 60000) {
    outStoreSet_('job', newJob);
    outEnsureContinueTrigger_();
    const when = Utilities.formatDate(new Date(startAt), outTz_(), 'EEE dd MMM yyyy, HH:mm');
    return { ok: true, msg: 'Scheduled: "' + d.campaign + '" starts ' + when + ' (within the hour after). You can close this window.', job: outJobStatus_() };
  }
  const r = outRunBatch_(d, testMode);
  if (testMode || r.stop === 'busy') return r;
  if (r.left > 0) {
    newJob.pausedNotified = r.stop === 'quota';
    outStoreSet_('job', newJob);
    outEnsureContinueTrigger_();
    if (r.stop === 'quota') outNotifyOwner_('paused', d, r);
  } else if (job) {
    outFinishJob_();
  }
  r.job = outJobStatus_();
  return r;
}

// The start time you chose, read in your Settings time zone.
function outLocalTime_(y, mo, da, h, mi) {
  const tz = outTz_();
  let t = Date.UTC(y, mo - 1, da, h, mi);
  for (let i = 0; i < 3; i++) {
    const shown = Utilities.formatDate(new Date(t), tz, 'yyyy-MM-dd HH:mm').match(/^(\d+)-(\d+)-(\d+) (\d+):(\d+)$/);
    const diff = Date.UTC(+shown[1], +shown[2] - 1, +shown[3], +shown[4], +shown[5]) - Date.UTC(y, mo - 1, da, h, mi);
    if (!diff) break;
    t -= diff;
  }
  return t;
}

function outreachStop() {
  outGuard_();
  const job = outStoreGet_('job');
  outFinishJob_();
  return { ok: true, msg: job ? 'Stopped "' + job.campaign + '". Nobody else gets it. Sending again with the same name carries on where it stopped.' : 'Nothing was running.', job: null };
}

function outreachJobMenu() {
  outGuard_();
  const s = outJobStatus_();
  const ui = SpreadsheetApp.getUi();
  if (!s) { ui.alert('No batch email is running.'); return; }
  ui.alert('Batch email "' + s.campaign + '"\n\n' + s.text);
}


// ── THE SENDING ENGINE ──────────────────────────────────────

// Code.gs's mail helper (it honours "Test Mode Email Override"). The new
// Code.gs calls it sendEmailSafe_ (not callable from the web page); older
// copies call it sendEmailSafe.
function outSendMail_(to, subject, body, opts) {
  const f = typeof sendEmailSafe_ === 'function' ? sendEmailSafe_ : sendEmailSafe;
  return f(to, subject, body, opts);
}

function outRunBatch_(d, testMode) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, msg: 'Another batch is sending right now. Try again in a few minutes.', left: -1, stop: 'busy' };
  try {
    setupOutreachTabsQuiet_();
    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const log   = ss.getSheetByName(OUT_TAB_LOG);
    const con   = ss.getSheetByName(OUT_TAB_CONTACTS);
    const brand = getEmailBranding();
    const sent  = outSentSet_(d.campaign);
    const todo  = outAudience_(d).list.filter(function(p) { return !sent[p.email]; });
    const start = Date.now();
    const charts = outChartsFor_(d, 'cid');                // the same chart pictures for everyone
    const hasCharts = Object.keys(charts.inline).length > 0;
    let quota = outQuotaLeft_();
    let done = 0, failed = 0, stop = '';

    // Sheet writes are saved up and written together every 20 emails (one
    // slow call to Google instead of three per email). The 'Last Emailed' and
    // 'Times Emailed' columns of Contacts are read once. If the run stops in
    // between, at most 20 log lines are missing; the time limit below leaves
    // plenty of room for the last write.
    const logRows = [];
    const conLast = con ? con.getLastRow() : 0;
    const conVals = conLast >= 2 ? con.getRange(2, 13, conLast - 1, 2).getValues() : [];
    let conDirty = false;
    const flush = function() {
      if (logRows.length) {
        log.getRange(log.getLastRow() + 1, 1, logRows.length, logRows[0].length).setValues(logRows);
        logRows.length = 0;
      }
      if (conDirty) { con.getRange(2, 13, conVals.length, 2).setValues(conVals); conDirty = false; }
    };

    try {
    for (let i = 0; i < todo.length; i++) {
      if (testMode && done >= OUT_TEST_MODE_MAX) { stop = 'test'; break; }
      if (quota <= 0) { stop = 'quota'; break; }
      if (Date.now() - start > OUT_TIME_BUDGET_MS) { stop = 'time'; break; }
      const p = todo[i];
      const lang = outLangFor_(d, p);
      try {
        const opts = { htmlBody: outRenderEmail_(d, p, brand, charts), name: brand.orgName };
        if (hasCharts) opts.inlineImages = charts.inline;
        outSendMail_(p.email, outSubjectFor_(d, p, brand), outPlainText_(d, p, brand), opts);
        quota--; done++;
        // Test mode: the email went to your override address, so it is logged as a test
        // and the real person will still get it when you send for real.
        logRows.push([new Date(), d.campaign, p.email, p.name, p.from, p.ref, testMode ? 'Test' : 'Sent', (testMode ? 'Test Mode Override, ' : '') + lang]);
        const ci = p.row - 2;
        if (!testMode && p.from === 'Contact' && ci >= 0 && ci < conVals.length) {
          conVals[ci] = [new Date(), (Number(conVals[ci][1]) || 0) + 1];
          conDirty = true;
        }
      } catch (err) {
        failed++;
        logRows.push([new Date(), d.campaign, p.email, p.name, p.from, p.ref, 'Failed', outClean_(err.message, 200)]);
      }
      if (logRows.length >= 20) flush();
    }
    } finally {
      flush();
    }

    const left = todo.length - done - failed;
    let msg = testMode ? 'TEST MODE: ' + done + ' email(s) went to your Test Mode Override address, not to clients.' : 'Sent: ' + done + '.';
    if (failed) msg += ' Failed: ' + failed + ' (see the Email Log tab; they are tried again next time).';
    if (left > 0 && stop === 'quota') msg += ' Paused: ' + left + ' still to go, because Gmail\'s daily limit is reached. It carries on by itself when Gmail allows more (it checks every hour), and emails you when it is finished. You can close this window.';
    if (left > 0 && stop === 'time')  msg += ' ' + left + ' still to go: it carries on by itself within the hour.';
    if (left > 0 && stop === 'test')  msg += ' Clear "Test Mode Email Override" on the Settings tab to send for real.';
    if (left <= 0 && !testMode) msg += ' Everyone you chose has this email now.';
    try { outRefreshToday_(true); } catch (e) { /* the Today tab can wait */ }
    return { ok: true, msg: msg, sent: done, failed: failed, left: Math.max(left, 0), stop: stop, testMode: testMode, total: todo.length + Object.keys(sent).length };
  } finally {
    lock.releaseLock();
  }
}

// Runs every hour while a batch is waiting (paused by the daily limit, or scheduled).
function outreachContinue(e) {
  if (!outFromTrigger_(e)) outGuard_();   // Google's hourly timer, or you
  const job = outStoreGet_('job');
  if (!job) { outDeleteContinueTrigger_(); return; }
  if (job.startAt && Date.now() < job.startAt) return;              // scheduled for later
  if (getSettingValue('Test Mode Email Override')) return;          // never auto-send in test mode
  if (outQuotaLeft_() <= 0) return;                                 // Gmail limit still reached
  const d = outCleanDraft_(job.draft);
  const r = outRunBatch_(d, false);
  if (r.stop === 'busy') return;
  if (r.left <= 0) {
    outNotifyOwner_('finished', d, r);
    outFinishJob_();
    return;
  }
  if (r.stop === 'quota') {
    if (!job.pausedNotified || r.sent > 0) outNotifyOwner_('paused', d, r);
    job.pausedNotified = true;
  }
  job.startAt = 0;
  outStoreSet_('job', job);
}

function outFinishJob_() {
  outStoreSet_('job', null);
  outDeleteContinueTrigger_();
}

function outEnsureContinueTrigger_() {
  const has = ScriptApp.getProjectTriggers().some(function(t) { return t.getHandlerFunction() === 'outreachContinue'; });
  if (!has) ScriptApp.newTrigger('outreachContinue').timeBased().everyHours(1).create();
}
function outDeleteContinueTrigger_() {
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === 'outreachContinue') ScriptApp.deleteTrigger(t); });
}

function outJobStatus_() {
  const job = outStoreGet_('job');
  if (!job) return null;
  const d = outCleanDraft_(job.draft);
  const sentSet = outSentSet_(d.campaign);
  const sent = Object.keys(sentSet).length;
  const left = outAudience_(d).list.filter(function(p) { return !sentSet[p.email]; }).length;
  const tz = outTz_();
  let text;
  if (job.startAt && Date.now() < job.startAt) text = 'Scheduled to start ' + Utilities.formatDate(new Date(job.startAt), tz, 'EEE dd MMM yyyy, HH:mm') + '. ' + left + ' people.';
  else text = sent + ' sent, ' + left + ' still to go. It carries on by itself when Gmail allows more (checked every hour).';
  return { campaign: job.campaign, sent: sent, left: left, startAt: job.startAt || 0, text: text };
}

// A short note to you (the Sheet owner) when a batch pauses or finishes.
function outNotifyOwner_(kind, d, r) {
  const to = outOwnerEmail_();
  if (!to) return;
  const s = outJobStatusFor_(d);
  const subject = kind === 'finished'
    ? 'Batch email finished: ' + d.campaign
    : 'Batch email paused: ' + d.campaign + ' (' + s.left + ' still to go)';
  const body = kind === 'finished'
    ? 'Your batch email "' + d.campaign + '" has gone to everyone you chose: ' + s.sent + ' sent in total.' + (r.failed ? ' ' + r.failed + ' failed; see the Email Log tab.' : '')
    : 'Your batch email "' + d.campaign + '" is paused because Gmail\'s daily sending limit is reached. ' + s.sent + ' sent so far, ' + s.left + ' still to go.\n\n' +
      'You do not need to do anything: it carries on by itself when Gmail allows more (it checks every hour), and you get another email when it is finished.\n\n' +
      'To stop it: open the Sheet, EFIC Outreach -> Send Batch Email -> "Stop the running batch".';
  try {
    GmailApp.sendEmail(to, subject, body, { name: 'EFIC Outreach' });
  } catch (e) {
    console.warn('Owner note not sent: ' + e.message);
  }
}
function outJobStatusFor_(d) {
  const sentSet = outSentSet_(d.campaign);
  const left = outAudience_(d).list.filter(function(p) { return !sentSet[p.email]; }).length;
  return { sent: Object.keys(sentSet).length, left: left };
}
