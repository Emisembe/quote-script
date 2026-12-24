// ============================================================
//  EFIC CLIENT INTEREST FORM — Google Apps Script
//  Version 1.0 | Reusable for any organisation
//  © Efic Consultancy Ltd 2026
// ============================================================
//
//  FILES IN THIS PROJECT:
//    Code.gs      ← this file (server-side logic)
//    Index.html   ← the web form (paste separately)
//
//  QUICK START:
//    1. Open a Google Sheet → Extensions → Apps Script
//    2. Paste Code.gs into Code.gs
//    3. Create a new HTML file called "Index" and paste Index.html
//    4. Run setupSpreadsheet() to create/update sheet tabs — safe to
//       re-run anytime, it only adds what's missing and never touches
//       existing Submissions, Recipients, or Settings you've filled in
//    5. Deploy → New Deployment → Web App (Anyone can access)
//    6. Run setupTriggers() to activate daily/weekly reports
//    7. Run setupDashboard() to add the KPI Dashboard tab
//
//  UPDATING LATER: pasting new code here never touches the sheet by
//  itself. After pasting, run setupSpreadsheet() to pick up any new
//  Settings rows, then go to Deploy → Manage Deployments → Edit
//  (pencil icon) → Version: New Version → Deploy, so the live web
//  app URL actually serves the new code (saving alone does not).
// ============================================================


// ── SHEET NAME CONSTANTS (edit here if you rename tabs) ────────────────────
const SHEET_SUBMISSIONS    = 'Submissions';
const SHEET_SETTINGS       = 'Settings';
const SHEET_RECIPIENTS     = 'Recipients';
const SHEET_DASHBOARD      = 'Dashboard';
const SHEET_DASHBOARD_DATA = '_DashboardData';
const SHEET_MARKETING      = 'Marketing';

// ── PIPELINE DEFAULTS (used to seed the Settings tab, and as a fallback
//    if those Settings rows are ever left blank) ───────────────────────────
const DEFAULT_PIPELINE_STAGES =
  'Stage 1 — Lead In, Stage 2 — Qualification, Stage 3 — Proposal, ' +
  'Stage 4 — Negotiation, Stage 5 — Committed, Stage 6 — Onboarding, ' +
  'Stage 7 — Active Client, Post-Service & Retention';
const DEFAULT_STATUS_OPTIONS = 'New, In Progress, Awaiting Client, On Hold, Lost, Done';

// These two must exactly match entries in Status Options (case-sensitive) —
// used to compute the Conversion Rate / Active Leads scorecards, and to
// keep the "Pipeline Stage" chart limited to active work rather than
// historical closed leads. If you rename Lost/Done in Settings, update
// these too.
const STATUS_LOST = 'Lost';
const STATUS_DONE = 'Done';

// Index.html stores the raw form value ('email','phone','whatsapp','other')
// in the Preferred Communication column — fine for the sheet, but the
// Dashboard's pie chart should show proper labels, not lowercase codes.
const COMM_METHOD_LABELS = { email: 'Email', phone: 'Phone Call', whatsapp: 'WhatsApp', other: 'Other' };


// ════════════════════════════════════════════════════════════
//  WEB APP ENTRY POINT
// ════════════════════════════════════════════════════════════

function doGet(e) {
  const template = HtmlService.createTemplateFromFile('Index');
  template.config = JSON.stringify(getPublicConfig());
  return template.evaluate()
    .setTitle(getSettingValue('Organisation Name') + ' — Client Interest Form')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}


// ════════════════════════════════════════════════════════════
//  PUBLIC CONFIG  (sent to the browser — no secrets here)
// ════════════════════════════════════════════════════════════

function getPublicConfig() {
  return {
    orgName:      getSettingValue('Organisation Name')    || 'Your Organisation',
    orgTagline:   getSettingValue('Organisation Tagline') || '',
    primaryColor: getSettingValue('Primary Color')        || '#14213D',
    accentColor:  getSettingValue('Accent Color')         || '#E7B165',
    logoUrl:      getSettingValue('Logo URL')             || '',
    clientPrefix: getSettingValue('Client Number Prefix') || 'CLIENT',
    defaultLang:  getSettingValue('Default Language')     || 'EN',
    gdprNotice:   getSettingValue('GDPR Notice')          || 'Your data is processed in accordance with GDPR and will only be used to respond to your enquiry.',
    // ── Branding / Typography ──────────────────────────────
    fontFamily:   getSettingValue('Font Family')          || '',
    fontUrl:      getSettingValue('Font URL')             || '',
    // ── Social Media & Website ─────────────────────────────
    website:      getSettingValue('Website URL')          || '',
    linkedin:     getSettingValue('LinkedIn URL')         || '',
    facebook:     getSettingValue('Facebook URL')         || '',
    instagram:    getSettingValue('Instagram URL')        || '',
    twitter:      getSettingValue('Twitter / X URL')      || '',
    whatsapp:     getSettingValue('WhatsApp Link')        || '',
    youtube:      getSettingValue('YouTube URL')          || ''
  };
}


// ════════════════════════════════════════════════════════════
//  FORM SUBMISSION
// ════════════════════════════════════════════════════════════

function submitForm(data) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_SUBMISSIONS);
    if (!sheet) throw new Error('Submissions sheet not found. Run setupSpreadsheet() first.');

    const clientNumber = generateClientNumber(sheet);
    const timestamp    = new Date();
    const initialStage = (getSettingValue('Pipeline Stages') || DEFAULT_PIPELINE_STAGES).split(',')[0].trim();

    // Flag returning clients (same email, an earlier submission) so staff
    // don't mistake a follow-up enquiry for a brand-new cold lead. Checked
    // before this row is appended, so it only ever looks at prior rows —
    // safe under the lock, no race with a concurrent submission.
    let internalNotes = '';
    if (data.email) {
      const priorLastRow = sheet.getLastRow();
      if (priorLastRow > 1) {
        const priorRows = sheet.getRange(2, 1, priorLastRow - 1, 4).getValues(); // A:D — Client Number, Timestamp, Full Name, Email
        const match = priorRows.find(r => String(r[3]).trim().toLowerCase() === data.email.trim().toLowerCase());
        if (match) {
          internalNotes = `Returning — previously ${match[0]}`;
        }
      }
    }

    const row = [
      clientNumber,                        // A  Client Number
      timestamp,                           // B  Timestamp
      data.fullName    || '',              // C  Full Name
      data.email       || '',              // D  Email
      data.phone       || '',             // E  Phone
      data.company     || '',             // F  Company
      data.country     || '',             // G  Country
      data.region      || '',             // H  Region / State
      data.city        || '',             // I  City
      (data.services || []).join(', '),   // J  Services of Interest
      data.needs       || '',             // K  Describe Needs
      data.communication || '',           // L  Preferred Communication
      data.followUpDate  || '',           // M  Follow-Up Date
      data.source      || '',             // N  How Did You Hear
      data.comments    || '',             // O  Additional Comments
      data.language    || 'EN',           // P  Form Language Used
      data.consent ? 'Yes' : 'No',       // Q  GDPR Consent
      initialStage,                      // R  Current Stage
      'New',                             // S  Status
      '',                                // T  Assigned To
      internalNotes                      // U  Internal Notes
    ];

    sheet.appendRow(row);

    // Format the new row
    const newRowIndex = sheet.getLastRow();
    sheet.getRange(newRowIndex, 1).setFontWeight('bold').setFontColor('#14213D');

    // The row is already saved at this point — everything below is
    // best-effort notification, wrapped so a failed email (Gmail quota, a
    // malformed address, a transient API hiccup) can never turn a
    // successful submission into a reported failure. Without this, the
    // client would see "something went wrong," resubmit, and end up with a
    // duplicate row for an enquiry that actually saved the first time.
    if (data.email) {
      try { sendClientConfirmation_(data, clientNumber); }
      catch (emailErr) { console.error('Confirmation email failed for ' + clientNumber + ':', emailErr.message); }
    }

    try { sendNewLeadAlert_(data, clientNumber); }
    catch (alertErr) { console.error('New lead alert failed for ' + clientNumber + ':', alertErr.message); }

    // Keep the Dashboard's KPIs and charts current. Safe no-op if the
    // Dashboard tab hasn't been set up yet (run setupDashboard() for that),
    // and wrapped so a dashboard hiccup never blocks the client's submission.
    try { refreshDashboard(); } catch (dashErr) { console.error('Dashboard refresh failed:', dashErr.message); }

    return { success: true, clientNumber: clientNumber };

  } catch (err) {
    console.error('submitForm error:', err.message);
    return { success: false, message: err.message };
  } finally {
    lock.releaseLock();
  }
}


// ════════════════════════════════════════════════════════════
//  CLIENT NUMBER GENERATOR
//  Format: PREFIX-YYYYMMDD-HHMMSS  e.g.  EFIC-20260908-154213
//  Timestamp-based so every submission gets a unique, sortable
//  reference — see the same-second collision guard below.
// ════════════════════════════════════════════════════════════

function generateClientNumber(sheet) {
  const prefix = getSettingValue('Client Number Prefix') || 'CLIENT';
  const tz     = getSettingValue('Timezone') || 'Europe/Berlin';
  const base   = `${prefix}-${Utilities.formatDate(new Date(), tz, 'yyyyMMdd-HHmmss')}`;

  // Same-second collision guard: submissions are serialized by LockService in
  // submitForm(), so the previous row is always the most recently written one.
  // If it already used this exact timestamp, append/increment a counter.
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const lastNumber = String(sheet.getRange(lastRow, 1).getValue());
    if (lastNumber === base || lastNumber.indexOf(base + '-') === 0) {
      const lastSuffix = parseInt(lastNumber.split('-').pop(), 10);
      const n = isNaN(lastSuffix) ? 2 : lastSuffix + 1;
      return `${base}-${n}`;
    }
  }

  return base;
}


// ════════════════════════════════════════════════════════════
//  EMAIL BRANDING  (shared header/footer "letterhead" used by
//  every outgoing email — confirmation, daily report, weekly report)
// ════════════════════════════════════════════════════════════

function getEmailBranding() {
  return {
    orgName:      getSettingValue('Organisation Name')    || 'Your Organisation',
    tagline:      getSettingValue('Organisation Tagline') || '',
    website:      getSettingValue('Website URL')          || '',
    phone:        getSettingValue('Phone Number')         || '',
    supportEmail: getSettingValue('Support Email')        || '',
    primaryColor: getSettingValue('Primary Color')        || '#14213D',
    accentColor:  getSettingValue('Accent Color')         || '#E7B165',
    address:      getSettingValue('Business Address')     || '',
    nav: [
      { label: 'Home',           url: getSettingValue('Home Page URL') },
      { label: 'About Us',       url: getSettingValue('About Page URL') },
      { label: 'Services',       url: getSettingValue('Services Page URL') },
      { label: 'Contact',        url: getSettingValue('Contact Page URL') },
      { label: 'Privacy Policy', url: getSettingValue('Privacy Policy URL') }
    ],
    social: [
      { label: 'Facebook',  url: getSettingValue('Facebook URL') },
      { label: 'Twitter',   url: getSettingValue('Twitter / X URL') },
      { label: 'LinkedIn',  url: getSettingValue('LinkedIn URL') },
      { label: 'Instagram', url: getSettingValue('Instagram URL') },
      { label: 'TikTok',    url: getSettingValue('TikTok URL') },
      { label: 'YouTube',   url: getSettingValue('YouTube URL') },
      { label: 'WhatsApp',  url: getSettingValue('WhatsApp Link') }
    ],
    paypalUrl: getSettingValue('PayPal / Donate URL') || '',
    banks: [
      {
        name: getSettingValue('Bank 1 Name'), accountName: getSettingValue('Bank 1 Account Name'),
        accountNumber: getSettingValue('Bank 1 Account Number'), sortCode: getSettingValue('Bank 1 Sort Code'),
        iban: getSettingValue('Bank 1 IBAN'), bic: getSettingValue('Bank 1 BIC / SWIFT')
      },
      {
        name: getSettingValue('Bank 2 Name'), accountName: getSettingValue('Bank 2 Account Name'),
        accountNumber: getSettingValue('Bank 2 Account Number'), sortCode: getSettingValue('Bank 2 Sort Code'),
        iban: getSettingValue('Bank 2 IBAN'), bic: getSettingValue('Bank 2 BIC / SWIFT')
      }
    ],
    legal: {
      managingDirector: getSettingValue('Managing Director')           || '',
      companyType:      getSettingValue('Company Type')                || '',
      regCountry:       getSettingValue('Registration Country')        || '',
      regNumber:        getSettingValue('Company Registration Number') || '',
      vat:              getSettingValue('VAT Number')                  || ''
    },
    confidentialityNotice: getSettingValue('Email Confidentiality Notice') || ''
  };
}

function buildEmailHeader(brand) {
  const contactLine = [brand.website, brand.phone].filter(Boolean).join(' &nbsp;·&nbsp; ');
  return `
    <div style="background:${brand.primaryColor};padding:28px 30px;text-align:center;">
      <h1 style="color:#fff;margin:0 0 6px;font-size:23px;">${brand.orgName}</h1>
      ${brand.tagline ? `<p style="color:${brand.accentColor};margin:0 0 8px;font-size:12px;letter-spacing:.5px;">${brand.tagline}</p>` : ''}
      ${contactLine ? `<p style="color:#C9D2E0;margin:0;font-size:11.5px;">${contactLine}</p>` : ''}
    </div>
    <div style="height:4px;background:${brand.accentColor};"></div>`;
}

function buildEmailFooter(brand) {
  const navHtml = brand.nav.filter(function(n){ return n.url; }).map(function(n){
    return `<a href="${n.url}" style="color:${brand.primaryColor};text-decoration:none;font-size:11px;">${n.label}</a>`;
  }).join(' &nbsp;|&nbsp; ');

  const socialHtml = brand.social.filter(function(s){ return s.url; }).map(function(s){
    return `<a href="${s.url}" style="display:inline-block;margin:3px;padding:7px 15px;border:1px solid #D8D8DC;border-radius:4px;font-size:11px;color:${brand.primaryColor};text-decoration:none;background:#fff;">${s.label}</a>`;
  }).join('');

  const paypalHtml = brand.paypalUrl ? `
    <div style="margin:6px 0 18px;">
      <a href="${brand.paypalUrl}" style="display:inline-block;background:${brand.accentColor};color:${brand.primaryColor};padding:11px 24px;border-radius:4px;font-size:12px;font-weight:bold;text-decoration:none;">Support Us via PayPal</a>
    </div>` : '';

  // Stacked by default (not side-by-side) so it reads correctly on any
  // screen width without depending on media-query support — several
  // mobile mail clients, Gmail's apps included, don't reliably apply
  // @media rules from an embedded <style> block.
  const banks = brand.banks.filter(function(b){ return b.name; });
  const bankBlock = function(b) {
    return `
    <div style="padding:8px 0;">
      <strong style="color:#555;">${b.name}</strong><br>
      ${b.accountName   ? `Account Name: ${b.accountName}<br>`     : ''}
      ${b.accountNumber ? `Account Number: ${b.accountNumber}<br>` : ''}
      ${b.sortCode      ? `Sort Code: ${b.sortCode}<br>`           : ''}
      ${b.iban          ? `IBAN: ${b.iban}<br>`                    : ''}
      ${b.bic           ? `BIC: ${b.bic}`                          : ''}
    </div>`;
  };
  const bankHtml = banks.length ? `
    <div style="max-width:400px;margin:0 auto 16px;font-size:10.5px;color:#777;text-align:center;">
      ${banks.map(bankBlock).join('<div style="border-top:1px solid #E0E0E4;margin:4px auto;width:60px;"></div>')}
    </div>` : '';

  const legalParts = [
    brand.legal.managingDirector ? `Managing Director: ${brand.legal.managingDirector}` : '',
    brand.legal.companyType,
    brand.legal.regCountry ? `Registered in ${brand.legal.regCountry}` : '',
    brand.legal.regNumber  ? `Reg No: ${brand.legal.regNumber}`        : '',
    brand.legal.vat        ? `VAT: ${brand.legal.vat}`                 : ''
  ].filter(Boolean);
  const legalHtml = legalParts.length ? `<p style="font-size:10px;color:#9A9AA2;margin:0 0 8px;">${legalParts.join(' &nbsp;·&nbsp; ')}</p>` : '';

  const addressParts = [brand.orgName, brand.address, brand.supportEmail].filter(Boolean);
  const addressHtml = addressParts.length ? `<p style="font-size:10px;color:#9A9AA2;margin:0;">${addressParts.join(' &nbsp;·&nbsp; ')}</p>` : '';

  // Always last, smallest, most muted — standard placement for a
  // confidentiality/legal boilerplate notice.
  const disclaimerHtml = brand.confidentialityNotice
    ? `<p style="font-size:9px;color:#AAAAAA;margin:14px 0 0;line-height:1.5;">${brand.confidentialityNotice}</p>`
    : '';

  return `
    <div style="background:#F7F7F9;padding:26px 30px;text-align:center;border-top:1px solid #ECECEE;">
      ${navHtml ? `<p style="margin:0 0 16px;">${navHtml}</p>` : ''}
      ${socialHtml ? `<div style="margin-bottom:16px;">${socialHtml}</div>` : ''}
      ${paypalHtml}
      ${bankHtml}
      ${legalHtml}
      ${addressHtml}
      ${disclaimerHtml}
    </div>`;
}

function wrapEmail(innerBodyHtml, brand, maxWidth) {
  maxWidth = maxWidth || 640;
  return `
    <div style="font-family:Arial,sans-serif;max-width:${maxWidth}px;margin:0 auto;border:1px solid #ECECEE;">
      ${buildEmailHeader(brand)}
      <div style="background:#fff;">${innerBodyHtml}</div>
      ${buildEmailFooter(brand)}
    </div>`;
}

// ════════════════════════════════════════════════════════════
//  CONFIRMATION EMAIL TO CLIENT
// ════════════════════════════════════════════════════════════

function sendClientConfirmation_(data, clientNumber) {
  const brand = getEmailBranding();
  const lang  = data.language || 'EN';

  const subjects = {
    EN: `Enquiry Received — Reference: ${clientNumber}`,
    DE: `Anfrage erhalten — Referenz: ${clientNumber}`,
    SW: `Ombi Limepokelewa — Kumbukumbu: ${clientNumber}`
  };

  const messages = {
    EN: {
      greeting: `Dear ${data.fullName},`,
      thanks:   'Your enquiry has been successfully registered. We will be in touch shortly via your preferred contact method.',
      refLabel: 'YOUR REFERENCE NUMBER',
      followUp: `Please keep this number for your records. A member of our team will contact you ${data.followUpDate ? 'on or before ' + data.followUpDate : 'as soon as possible'}.`,
      services: 'Services requested:',
      regards:  'Kind regards,'
    },
    DE: {
      greeting: `Sehr geehrte(r) ${data.fullName},`,
      thanks:   'Ihre Anfrage wurde erfolgreich registriert. Wir werden uns bald über Ihre bevorzugte Kontaktmethode bei Ihnen melden.',
      refLabel: 'IHRE REFERENZNUMMER',
      followUp: `Bitte bewahren Sie diese Nummer auf. Ein Mitglied unseres Teams wird sich ${data.followUpDate ? 'bis spätestens ' + data.followUpDate : 'so bald wie möglich'} bei Ihnen melden.`,
      services: 'Gewünschte Dienstleistungen:',
      regards:  'Mit freundlichen Grüßen,'
    },
    SW: {
      greeting: `Mpendwa ${data.fullName},`,
      thanks:   'Ombi lako limesajiliwa kwa mafanikio. Tutawasiliana nawe hivi karibuni kupitia njia yako unayopendelea.',
      refLabel: 'NAMBARI YAKO YA KUMBUKUMBU',
      followUp: `Tafadhali hifadhi nambari hii. Mwanachama wa timu yetu atawasiliana nawe ${data.followUpDate ? 'kabla ya ' + data.followUpDate : 'haraka iwezekanavyo'}.`,
      services: 'Huduma zilizoombwa:',
      regards:  'Tafadhali pokea salamu,'
    }
  };

  const m = messages[lang] || messages.EN;

  const bodyHtml = `
    <div style="padding:28px 24px;">
      <p style="margin:0 0 18px;color:#333;font-size:14px;">${m.greeting}</p>
      <p style="margin:0 0 18px;color:#333;font-size:14px;">${m.thanks}</p>
      <div style="background:${brand.primaryColor};border-radius:8px;padding:16px 10px;text-align:center;margin:0 0 20px;">
        <p style="color:${brand.accentColor};margin:0 0 6px;font-size:11px;letter-spacing:1.5px;">${m.refLabel}</p>
        <p style="color:#fff;margin:0;font-size:20px;line-height:1.3;font-weight:bold;letter-spacing:.5px;white-space:nowrap;">${clientNumber}</p>
      </div>
      <p style="margin:0 0 12px;color:#555;font-size:13.5px;">${m.followUp}</p>
      <p style="margin:0 0 24px;color:#555;font-size:13.5px;">${m.services} <strong>${(data.services||[]).join(', ')}</strong></p>
      <p style="margin:0;color:#333;font-size:14px;">${m.regards}<br><strong>${brand.orgName}</strong>${brand.supportEmail ? `<br><a href="mailto:${brand.supportEmail}" style="color:${brand.primaryColor};">${brand.supportEmail}</a>` : ''}</p>
    </div>`;

  const html = wrapEmail(bodyHtml, brand, 600);
  const subj = subjects[lang] || subjects.EN;

  sendEmailSafe_(data.email, subj, '', { htmlBody: html, name: brand.orgName });
}


// ════════════════════════════════════════════════════════════
//  INSTANT NEW LEAD ALERT — fires once per submission, in addition to the
//  daily/weekly summaries, so staff find out the moment an enquiry comes
//  in rather than waiting for the next morning's report or opening the
//  sheet. Reuses sendToRecipients_() and its own opt-in column on the
//  Recipients tab, so it respects the same Active/opt-in rules as the
//  other reports.
// ════════════════════════════════════════════════════════════
function sendNewLeadAlert_(data, clientNumber) {
  const brand = getEmailBranding();
  const bodyHtml = `
    <div style="padding:28px 30px;">
      <h2 style="color:${brand.primaryColor};font-size:17px;margin:0 0 16px;">New Lead — ${clientNumber}</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13.5px;color:#333;">
        <tr><td style="padding:6px 0;color:#888;width:140px;">Name</td><td style="padding:6px 0;font-weight:bold;">${data.fullName || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#888;">Email</td><td style="padding:6px 0;">${data.email || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#888;">Phone</td><td style="padding:6px 0;">${data.phone || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#888;">Company</td><td style="padding:6px 0;">${data.company || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#888;">Country</td><td style="padding:6px 0;">${data.country || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#888;">Services</td><td style="padding:6px 0;">${(data.services || []).join(', ') || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#888;vertical-align:top;">Needs</td><td style="padding:6px 0;">${data.needs || '—'}</td></tr>
      </table>
      <p style="margin:20px 0 0;font-size:12.5px;color:#888;">Open the Submissions tab in your CRM sheet for full details and to update Stage/Status.</p>
    </div>`;
  const html = wrapEmail(bodyHtml, brand, 600);
  sendToRecipients_(`[${brand.orgName}] New Lead — ${clientNumber}`, html, 'New Lead Alert');
}


// ════════════════════════════════════════════════════════════
//  BREAKDOWN AGGREGATION  (shared by the daily/weekly reports
//  and the Dashboard tab, so all three always agree)
// ════════════════════════════════════════════════════════════

function computeBreakdowns(rows) {
  const services = {}, sources = {}, countries = {}, languages = {}, stages = {}, commMethods = {}, statuses = {};
  rows.forEach(function(r) {
    String(r[9]).split(', ').forEach(function(s) {
      if (s.trim()) services[s.trim()] = (services[s.trim()] || 0) + 1;
    });
    const src    = r[13] || 'Unknown';  sources[src]      = (sources[src]      || 0) + 1;
    const cntry  = r[6]  || 'Unknown';  countries[cntry]  = (countries[cntry]  || 0) + 1;
    const lang   = r[15] || 'EN';       languages[lang]   = (languages[lang]   || 0) + 1;
    const stage  = r[17] || 'Stage 1';  stages[stage]     = (stages[stage]     || 0) + 1;
    const comm   = r[11] || 'Unknown';  commMethods[comm] = (commMethods[comm] || 0) + 1;
    const status = r[18] || 'New';      statuses[status]  = (statuses[status]  || 0) + 1;
  });
  return { services, sources, countries, languages, stages, commMethods, statuses };
}


// ════════════════════════════════════════════════════════════
//  DAILY REPORT
// ════════════════════════════════════════════════════════════

function sendDailyReport(e) {
  if (!crmFromTrigger_(e)) crmGuard_(); // the timer, or you from the menu
  const ss      = SpreadsheetApp.getActiveSpreadsheet();
  const sheet   = ss.getSheetByName(SHEET_SUBMISSIONS);
  const brand   = getEmailBranding();
  const tz      = getSettingValue('Timezone') || 'Europe/Berlin';

  // Daily fallback refresh — keeps the Dashboard's rolling 7/30-day
  // windows current even on days with zero new submissions.
  try { refreshDashboard(); } catch (dashErr) { console.error('Dashboard refresh failed:', dashErr.message); }

  const now       = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);
  const endOfYday = new Date(yesterday);
  endOfYday.setHours(23, 59, 59, 999);

  const allData = sheet.getLastRow() > 1
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 21).getValues()
    : [];

  const newLeads = allData.filter(row => {
    const ts = new Date(row[1]);
    return ts >= yesterday && ts <= endOfYday;
  });

  const reportDate   = Utilities.formatDate(yesterday, tz, 'dd MMMM yyyy');
  const totalAllTime = allData.length;

  // Service breakdown
  const svcCount = computeBreakdowns(newLeads).services;

  // Stacked cards, not a wide table — a 6-column table just squeezes on a
  // phone screen (text wraps 3-4 lines deep) since email clients, Gmail's
  // mobile apps included, can't be relied on to apply @media rules that
  // would otherwise reflow it. Cards read the same at any width.
  const leadCards = newLeads.map(r => `
    <div style="border:1px solid #eee;border-radius:6px;padding:12px 14px;margin-bottom:10px;background:#fff;">
      <div style="font-size:13px;margin-bottom:8px;">
        <strong style="color:#14213D;">${r[0]}</strong>
        &nbsp;&nbsp;<span style="background:#E7F3E7;color:#2E7D32;padding:2px 8px;border-radius:12px;font-size:11px;">${r[17] || 'Stage 1'}</span>
      </div>
      <div style="font-size:12px;color:#555;line-height:1.7;">
        <strong style="color:#333;">Name:</strong> ${r[2]}<br>
        <strong style="color:#333;">Email:</strong> ${r[3]}<br>
        <strong style="color:#333;">Country:</strong> ${r[6]}<br>
        <strong style="color:#333;">Services:</strong> ${r[9]}
      </div>
    </div>`).join('');

  const svcRows = Object.entries(svcCount).sort((a,b) => b[1]-a[1]).map(([s,c]) => `
    <tr>
      <td style="padding:7px 12px;border-bottom:1px solid #eee;">${s}</td>
      <td style="padding:7px 12px;border-bottom:1px solid #eee;text-align:center;font-weight:bold;color:#14213D;">${c}</td>
    </tr>`).join('');

  const bodyHtml = `
    <div style="padding:20px 30px 0;">
      <p style="color:${brand.primaryColor};margin:0;font-size:14px;font-weight:700;">Daily Lead Report — ${reportDate}</p>
    </div>

    <!-- Three numbers side by side. A table, not flex: Gmail removes display:flex. -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:16px;border-top:1px solid #EEE;border-bottom:3px solid ${brand.accentColor};">
      <tr>
        <td style="padding:16px 6px;text-align:center;vertical-align:top;width:33%;background:${brand.primaryColor};">
          <div style="font-size:28px;line-height:1.1;font-weight:bold;white-space:nowrap;color:${brand.accentColor};">${newLeads.length}</div>
          <div style="font-size:11px;line-height:1.3;margin-top:4px;color:#C9D2E0;">New Leads Yesterday</div>
        </td>
        <td style="padding:16px 6px;text-align:center;vertical-align:top;width:33%;background:#0F1A30;">
          <div style="font-size:28px;line-height:1.1;font-weight:bold;white-space:nowrap;color:#fff;">${totalAllTime}</div>
          <div style="font-size:11px;line-height:1.3;margin-top:4px;color:#C9D2E0;">Total All-Time Leads</div>
        </td>
        <td style="padding:16px 6px;text-align:center;vertical-align:top;width:33%;background:${brand.accentColor};">
          <div style="font-size:28px;line-height:1.1;font-weight:bold;white-space:nowrap;color:${brand.primaryColor};">${Object.keys(svcCount).length}</div>
          <div style="font-size:11px;line-height:1.3;margin-top:4px;color:${brand.primaryColor};">Services Requested</div>
        </td>
      </tr>
    </table>

    <div style="padding:28px 30px;background:#FAFAFA;">
      <h2 style="color:${brand.primaryColor};font-size:15px;margin:0 0 16px;border-left:4px solid ${brand.accentColor};padding-left:10px;">
        New Leads — ${reportDate}
      </h2>
      ${newLeads.length > 0 ? leadCards : `<p style="color:#888;font-style:italic;">No new leads received yesterday.</p>`}

      ${svcRows ? `
      <h2 style="color:${brand.primaryColor};font-size:15px;margin:30px 0 16px;border-left:4px solid ${brand.accentColor};padding-left:10px;">Service Breakdown</h2>
      <table style="width:50%;border-collapse:collapse;font-size:13px;background:#fff;border-radius:6px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.07);">
        <thead>
          <tr style="background:${brand.primaryColor};color:${brand.accentColor};">
            <th style="padding:8px 12px;text-align:left;">Service</th>
            <th style="padding:8px 12px;text-align:center;">Count</th>
          </tr>
        </thead>
        <tbody>${svcRows}</tbody>
      </table>` : ''}
    </div>

    <div style="padding:14px 30px;text-align:center;">
      <p style="color:#AAA;font-size:11px;margin:0;">
        Automated daily report from ${brand.orgName} CRM System. Manage recipients &amp; settings in the Google Sheet → Recipients &amp; Settings tabs.
      </p>
    </div>`;

  const html = wrapEmail(bodyHtml, brand, 720);
  const subject = `[${brand.orgName}] Daily Lead Report — ${reportDate}`;
  sendToRecipients_(subject, html, 'Daily Report');
}


// ════════════════════════════════════════════════════════════
//  WEEKLY REPORT
// ════════════════════════════════════════════════════════════

function sendWeeklyReport(e) {
  if (!crmFromTrigger_(e)) crmGuard_(); // the timer, or you from the menu
  const ss      = SpreadsheetApp.getActiveSpreadsheet();
  const sheet   = ss.getSheetByName(SHEET_SUBMISSIONS);
  const brand   = getEmailBranding();
  const tz      = getSettingValue('Timezone') || 'Europe/Berlin';

  const now           = new Date();
  const weekStart     = new Date(now);
  weekStart.setDate(now.getDate() - 7);
  weekStart.setHours(0, 0, 0, 0);

  const allData = sheet.getLastRow() > 1
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 21).getValues()
    : [];

  const weekLeads = allData.filter(r => new Date(r[1]) >= weekStart);

  const weekStartStr = Utilities.formatDate(weekStart, tz, 'dd MMM');
  const weekEndStr   = Utilities.formatDate(now,       tz, 'dd MMM yyyy');

  // Breakdowns
  const breakdowns = computeBreakdowns(weekLeads);
  const svcCount    = breakdowns.services;
  const srcCount    = breakdowns.sources;
  const cntryCount  = breakdowns.countries;
  const langCount   = breakdowns.languages;

  const mkTable = (obj, label1, label2) => {
    const rows = Object.entries(obj).sort((a,b) => b[1]-a[1])
      .map(([k,v]) => `<tr>
        <td style="padding:7px 12px;border-bottom:1px solid #eee;">${k}</td>
        <td style="padding:7px 12px;border-bottom:1px solid #eee;text-align:center;font-weight:bold;color:${brand.primaryColor};">${v}</td>
      </tr>`).join('');
    return rows ? `
      <table style="width:100%;border-collapse:collapse;font-size:13px;background:#fff;border-radius:6px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:24px;">
        <thead><tr style="background:${brand.primaryColor};color:${brand.accentColor};">
          <th style="padding:10px 12px;text-align:left;">${label1}</th>
          <th style="padding:10px 12px;text-align:center;">${label2}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>` : '<p style="color:#888;font-style:italic;">No data.</p>';
  };

  const bodyHtml = `
    <div style="padding:20px 30px 0;">
      <p style="color:${brand.primaryColor};margin:0;font-size:14px;font-weight:700;">Weekly Lead Report — ${weekStartStr} to ${weekEndStr}</p>
    </div>

    <!-- Three numbers side by side. A table, not flex: Gmail removes display:flex. -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:16px;border-top:1px solid #EEE;border-bottom:3px solid ${brand.accentColor};">
      <tr>
        <td style="padding:16px 6px;text-align:center;vertical-align:top;width:33%;background:${brand.primaryColor};">
          <div style="font-size:28px;line-height:1.1;font-weight:bold;white-space:nowrap;color:${brand.accentColor};">${weekLeads.length}</div>
          <div style="font-size:11px;line-height:1.3;margin-top:4px;color:#C9D2E0;">Leads This Week</div>
        </td>
        <td style="padding:16px 6px;text-align:center;vertical-align:top;width:33%;background:#0F1A30;">
          <div style="font-size:28px;line-height:1.1;font-weight:bold;white-space:nowrap;color:#fff;">${allData.length}</div>
          <div style="font-size:11px;line-height:1.3;margin-top:4px;color:#C9D2E0;">All-Time Leads</div>
        </td>
        <td style="padding:16px 6px;text-align:center;vertical-align:top;width:33%;background:${brand.accentColor};">
          <div style="font-size:28px;line-height:1.1;font-weight:bold;white-space:nowrap;color:${brand.primaryColor};">${Object.keys(cntryCount).length}</div>
          <div style="font-size:11px;line-height:1.3;margin-top:4px;color:${brand.primaryColor};">Countries</div>
        </td>
      </tr>
    </table>

    <div style="padding:28px 30px;background:#FAFAFA;">
      <h2 style="color:${brand.primaryColor};font-size:15px;margin:0 0 12px;border-left:4px solid ${brand.accentColor};padding-left:10px;">Services of Interest</h2>
      ${mkTable(svcCount, 'Service', 'Enquiries')}

      <h2 style="color:${brand.primaryColor};font-size:15px;margin:0 0 12px;border-left:4px solid ${brand.accentColor};padding-left:10px;">Lead Sources</h2>
      ${mkTable(srcCount, 'Source', 'Count')}

      <h2 style="color:${brand.primaryColor};font-size:15px;margin:0 0 12px;border-left:4px solid ${brand.accentColor};padding-left:10px;">Countries</h2>
      ${mkTable(cntryCount, 'Country', 'Leads')}

      <h2 style="color:${brand.primaryColor};font-size:15px;margin:0 0 12px;border-left:4px solid ${brand.accentColor};padding-left:10px;">Form Language Used</h2>
      ${mkTable(langCount, 'Language', 'Submissions')}
    </div>

    <div style="padding:14px 30px;text-align:center;">
      <p style="color:#AAA;font-size:11px;margin:0;">
        Automated weekly report from ${brand.orgName} CRM System. Manage recipients &amp; settings in the Google Sheet → Recipients &amp; Settings tabs.
      </p>
    </div>`;

  const html = wrapEmail(bodyHtml, brand, 720);
  const subject = `[${brand.orgName}] Weekly Lead Report — ${weekStartStr} to ${weekEndStr}`;
  sendToRecipients_(subject, html, 'Weekly Report');
}


// ════════════════════════════════════════════════════════════
//  SEND REPORT TO RECIPIENTS LIST
// ════════════════════════════════════════════════════════════

function sendToRecipients_(subject, htmlBody, reportType) {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_RECIPIENTS);
  if (!sheet || sheet.getLastRow() < 2) return;

  // D = daily, E = weekly, F = new lead alerts — each recipient opts into
  // whichever of these they actually want.
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 6).getValues();
  const col  = reportType === 'Daily Report' ? 3 : reportType === 'Weekly Report' ? 4 : 5;

  data.forEach(row => {
    const email  = String(row[0]).trim();
    const active = String(row[2]).trim().toLowerCase();
    const wants  = String(row[col]).trim().toLowerCase();

    if (email && active === 'yes' && wants === 'yes') {
      try {
        sendEmailSafe_(email, subject, '', { htmlBody });
      } catch (err) {
        console.error(`Failed to send to ${email}: ${err.message}`);
      }
    }
  });
}


// ════════════════════════════════════════════════════════════
//  TEST MODE EMAIL OVERRIDE — safe-send wrapper
//  Every outgoing email in the system routes through this instead of
//  calling GmailApp.sendEmail directly. While 'Test Mode Email Override'
//  has a value in Settings, every email — confirmations, new-lead alerts,
//  daily/weekly reports, marketing, Offer/Invoice/Follow-Up — is redirected
//  there instead of the real recipient, with the real recipient named in
//  the subject line so you can still tell them apart. Clear the Settings
//  value to resume sending to real recipients.
// ════════════════════════════════════════════════════════════
function sendEmailSafe_(to, subject, body, options) {
  const override = getSettingValue('Test Mode Email Override').trim();
  if (!override) {
    GmailApp.sendEmail(to, subject, body, options);
    return;
  }
  GmailApp.sendEmail(override, `[TEST MODE → ${to}] ${subject}`, body, options);
}


// ════════════════════════════════════════════════════════════
//  WHO MAY RUN WHAT
// ════════════════════════════════════════════════════════════
// The web address of your form (/exec) is open to everyone. From that page,
// a visitor's browser can call any function of this project whose name does
// not end in "_". So the helpers that send email end in "_" (only the code
// itself can call them), and every menu action first checks that you, or an
// editor of this Sheet, started it. Open to everyone on purpose: doGet,
// doPost, getPublicConfig and submitForm (the form itself).
function crmGuard_() {
  let me = '', active = '', editors = [];
  try { me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { /* unknown */ }
  try { active = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { /* unknown */ }
  if (active && active === me) return;
  try { editors = SpreadsheetApp.getActiveSpreadsheet().getEditors().map(u => String(u.getEmail()).toLowerCase()); } catch (e) { /* none */ }
  if (active && editors.indexOf(active) !== -1) return;
  throw new Error('This can only be run from the Sheet, by its owner or an editor.');
}

// True when Google's own timer started the run (the daily and weekly
// reports). Its event names one of this project's triggers, which a visitor
// cannot know.
function crmFromTrigger_(e) {
  if (!e || !e.triggerUid) return false;
  try { return ScriptApp.getProjectTriggers().some(t => String(t.getUniqueId()) === String(e.triggerUid)); } catch (x) { return false; }
}


// ════════════════════════════════════════════════════════════
//  SETTINGS HELPER
// ════════════════════════════════════════════════════════════

// The Settings tab is read once per run and kept in memory (each run of the
// script starts fresh, so a change you make on the tab is seen next time).
// Before, every single setting re-read the whole tab: an email needed about
// 20 reads, which is what makes long runs hit Google's 6-minute limit.
const SETTINGS_MEMO_ = { data: null };
function settingsData_() {
  if (!SETTINGS_MEMO_.data) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SETTINGS);
    SETTINGS_MEMO_.data = sheet ? sheet.getDataRange().getValues() : [];
  }
  return SETTINGS_MEMO_.data;
}

function getSettingValue(key) {
  try {
    const row   = settingsData_().find(r => String(r[0]).trim() === key);
    return row ? String(row[1]).trim() : '';
  } catch (e) {
    return '';
  }
}

// Writes a Settings value from code — used so "Create Starter Offer
// Template" can save the new template's Drive file ID back into Settings
// automatically, without asking the user to copy/paste an ID by hand.
function setSettingValue(key, value) {
  crmGuard_();
  SETTINGS_MEMO_.data = null; // read fresh after a change
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SETTINGS);
  if (!sheet) return;
  const data = sheet.getDataRange().getValues();
  for (let i = 0; i < data.length; i++) {
    if (String(data[i][0]).trim() === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value, '']); // key not found — add it as a new row
}


// ════════════════════════════════════════════════════════════
//  SETUP: CREATE / UPDATE SHEETS & HEADERS
//  Safe to re-run anytime — only creates sheets that don't exist
//  yet and adds Settings rows that aren't already there. It never
//  clears or overwrites existing Submissions, Recipients, or
//  Settings values you've already filled in.
// ════════════════════════════════════════════════════════════

function setupSpreadsheet() {
  crmGuard_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const subHdrs = [
    'Client Number','Timestamp','Full Name','Email','Phone',
    'Company','Country','Region / State','City',
    'Services of Interest','Describe Needs','Preferred Communication',
    'Follow-Up Date','How Did You Hear','Additional Comments',
    'Form Language','GDPR Consent','Stage','Status',
    'Assigned To','Internal Notes'
  ];

  const setRows = [
    ['Setting','Value','Description'],
    ['Organisation Name',      'EFIC Consultancy',          'Name shown on form header and emails'],
    ['Organisation Tagline',   'Your trusted partner',      'Short tagline shown below org name'],
    ['Client Number Prefix',   'EFIC',                      'Prefix for client IDs — e.g. EFIC → EFIC-20260908-154213'],
    ['Primary Color',          '#14213D',                   'Main brand colour (hex) — used for form header'],
    ['Accent Color',           '#E7B165',                   'Accent colour (hex) — used for highlights'],
    ['Logo URL',               '',                          'Direct URL to your logo image (leave blank to use text)'],
    ['Default Language',       'EN',                        'Default language on first load: EN | DE | SW'],
    ['Daily Report Time',      '07:00',                     'Time to send daily report — 24h format e.g. 07:00'],
    ['Weekly Report Day',      'Monday',                    'Day to send weekly report: Monday–Sunday'],
    ['Weekly Report Time',     '08:00',                     'Time to send weekly report — 24h format'],
    ['Timezone',               'Europe/Berlin',             'Timezone for triggers e.g. Europe/Berlin | Africa/Nairobi | UTC'],
    ['GDPR Notice',            'Your data is processed in accordance with GDPR and will only be used to respond to your enquiry.',
                                                            'Consent text shown at bottom of form'],
    // ── System / Testing ───────────────────────────────────
    ['Test Mode Email Override', '',                       'While set, EVERY outgoing email (confirmations, new-lead alerts, reports, marketing, Offer/Invoice/Follow-Up) is redirected to this address instead of the real recipient — the real recipient still shows in the subject line. Clear this to resume sending to real recipients.'],
    // ── Pipeline (Submissions tab dropdowns) ──────────────
    ['Pipeline Stages',        DEFAULT_PIPELINE_STAGES,     'Comma-separated dropdown options for the Stage column in Submissions'],
    ['Status Options',         DEFAULT_STATUS_OPTIONS,      'Comma-separated dropdown options for the Status column in Submissions'],
    // ── Marketing Campaign (Marketing tab) ────────────────
    ['Marketing Email Subject', '',                         '{{Name}} works here too, same as the body — leave blank to disable sending'],
    ['Marketing Email Body',    '',                          'Message body (basic HTML OK, e.g. <br> and <a>) — write {{Name}} anywhere to insert the client\'s full name. Wrapped in your usual header/footer automatically'],
    // ── Offer Documents (Generate & Send Offer) ───────────
    ['Offer Template Doc ID',  '',                          'Google Doc used as the offer template — set automatically by "Create Starter Offer Template"'],
    ['Offer Validity Days',    '14',                        'How many days an offer stays valid from the day it\'s generated'],
    ['Offer Email Subject',    'Your Offer from {{OrgName}} — Reference {{OfferReference}}',
                                                            'Subject line for the offer email — {{ClientName}}, {{OfferReference}}, {{OrgName}}, {{ValidUntil}} all work here'],
    ['Offer Email Body',       'Dear {{ClientName}},<br><br>Please find attached our offer for your review. This offer is valid until {{ValidUntil}}.<br><br>Feel free to reach out with any questions.<br><br>Warm regards,<br>{{OrgName}}',
                                                            'Message body for the offer email (basic HTML OK) — same {{tokens}} as the subject'],
    // ── Invoice Documents (Generate & Send Invoice) ───────
    ['Invoice Template Doc ID',       '',                   'Google Doc used as the invoice template — set automatically by "Create Starter Invoice Template"'],
    ['Invoice Number Prefix',         'INV',                'Prefix for invoice numbers — e.g. INV → INV-20260910-153245'],
    ['Invoice Payment Terms Days',    '14',                 'How many days a client has to pay from the invoice date (e.g. 14 = Net 14)'],
    ['Invoice Email Subject',         'Invoice from {{OrgName}} — {{InvoiceNumber}}',
                                                            'Subject line for the invoice email — same {{tokens}} as the invoice document work here'],
    ['Invoice Email Body',            'Dear {{ClientName}},<br><br>{{CorrectionNote}}Please find attached invoice {{InvoiceNumber}} for {{AmountDue}} {{Currency}}, due by {{DueDate}}.<br><br>Payment details are included in the attached invoice.<br><br>Warm regards,<br>{{OrgName}}',
                                                            'Message body for the invoice email (basic HTML OK) — same {{tokens}} as the subject'],
    // ── Follow-Up Notification (Send Follow-Up to Selected Client) ──
    ['Follow-Up Email Subject',       'Following up on your enquiry — {{OrgName}}',
                                                            'Subject line for the follow-up email — any Submissions column works as a {{token}} here (e.g. {{Stage}}, {{Status}}), same as {{ClientName}}, {{OrgName}}'],
    ['Follow-Up Email Body',          'Dear {{ClientName}},<br><br>We wanted to check in on your enquiry with {{OrgName}}. Here\'s where things currently stand:<br><br>Current Stage: <strong>{{Stage}}</strong><br>Services of Interest: {{Services}}<br><br>[Add a line here about what we\'re waiting on from you — e.g. a document, a decision, a confirmation.]<br><br>Please let us know if you have any questions in the meantime.<br><br>Warm regards,<br>{{OrgName}}',
                                                            'Message body for the follow-up email (basic HTML OK) — write {{ColumnName}} for any Submissions column, e.g. {{Stage}}, {{Status}}, {{Assigned To}}, {{Internal Notes}}'],
    // ── Typography ───────────────────────────────────────
    ['Font Family',            '',                          'Google Font name e.g. Montserrat | Roboto | Open Sans | Lato (leave blank for system font)'],
    ['Font URL',               '',                          'Paste your Google Fonts CSS @import URL — e.g. https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800&display=swap'],
    // ── Social Media & Website ───────────────────────────
    ['Website URL',            '',                          'Your website e.g. https://efic.com'],
    ['LinkedIn URL',           '',                          'LinkedIn company or personal page URL'],
    ['Facebook URL',           '',                          'Facebook page URL'],
    ['Instagram URL',          '',                          'Instagram profile URL'],
    ['Twitter / X URL',        '',                          'Twitter / X profile URL'],
    ['WhatsApp Link',          '',                          'WhatsApp click-to-chat link e.g. https://wa.me/4915112345678'],
    ['YouTube URL',            '',                          'YouTube channel URL'],
    ['TikTok URL',             '',                          'TikTok profile URL'],
    // ── Contact Details (email header/footer) ─────────────
    ['Phone Number',           '',                          'Phone number shown in email header e.g. +49 30 12345678'],
    ['Support Email',          '',                          'Support/contact email shown in email sign-off and footer'],
    ['Business Address',       '',                          'Full postal address shown in email footer'],
    // ── Website Navigation Links (email footer nav row) ───
    ['Home Page URL',          '',                          'Link for "Home" in email footer nav'],
    ['About Page URL',         '',                          'Link for "About Us" in email footer nav'],
    ['Services Page URL',      '',                          'Link for "Services" in email footer nav'],
    ['Contact Page URL',       '',                          'Link for "Contact" in email footer nav'],
    ['Privacy Policy URL',     '',                          'Link for "Privacy Policy" in email footer nav'],
    // ── Payment / Support (email footer) ──────────────────
    ['PayPal / Donate URL',    '',                          'Link for the "Support Us via PayPal" button in email footer'],
    ['Bank 1 Name',            '',                          'e.g. Barclays Bank PLC — leave blank to hide bank details entirely'],
    ['Bank 1 Account Name',    '',                          'Account holder name'],
    ['Bank 1 Account Number',  '',                          'Account number'],
    ['Bank 1 Sort Code',       '',                          'Sort code (UK) or routing number'],
    ['Bank 1 IBAN',            '',                          'IBAN'],
    ['Bank 1 BIC / SWIFT',     '',                          'BIC / SWIFT code'],
    ['Bank 2 Name',            '',                          'Second bank account — leave blank if you only use one'],
    ['Bank 2 Account Name',    '',                          'Account holder name'],
    ['Bank 2 Account Number',  '',                          'Account number'],
    ['Bank 2 Sort Code',       '',                          'Sort code (UK) or routing number'],
    ['Bank 2 IBAN',            '',                          'IBAN'],
    ['Bank 2 BIC / SWIFT',     '',                          'BIC / SWIFT code'],
    // ── Legal / Registration (email footer legal line) ────
    ['Managing Director',      '',                          'Shown in email footer legal line'],
    ['Company Type',           '',                          'e.g. Limited Company'],
    ['Registration Country',   '',                          'e.g. England & Wales'],
    ['Company Registration Number', '',                     'Company registration number'],
    ['VAT Number',             '',                          'VAT registration number'],
    ['Email Confidentiality Notice',
     'IMPORTANT: The contents of this email and any attachments are confidential. They are intended for the named recipient(s) only. If you have received this email by mistake, please notify the sender immediately and do not disclose the contents to anyone or make copies thereof.<br><br>Die Inhalte dieser E‑Mail sind vertraulich und ausschließlich für den Adressaten bestimmt. Die Weitergabe oder Veröffentlichung dieser Nachricht ist ohne ausdrückliche Zustimmung des Absenders untersagt. Gemäß § 17 Urheberrechtsgesetz ist für die Veröffentlichung, Vervielfältigung oder Verbreitung ein Einverständnis des Urhebers erforderlich. Zuwiderhandlungen werden strafrechtlich verfolgt. Sollten Sie diese E‑Mail irrtümlich erhalten haben, bitten wir Sie, den Absender zu informieren und die Nachricht zu löschen. Vielen Dank für Ihr Verständnis.',
     'Shown at the very bottom of every email (basic HTML OK, e.g. <br>) — leave blank to remove it entirely'],
  ];

  const recHdrs = ['Email Address','Name','Active (Yes/No)','Daily Report (Yes/No)','Weekly Report (Yes/No)','New Lead Alerts (Yes/No)'];

  // ── SUBMISSIONS ── create only if missing. Never touch an existing sheet.
  let sub = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (!sub) {
    sub = ss.insertSheet(SHEET_SUBMISSIONS);
    sub.getRange(1,1,1,subHdrs.length).setValues([subHdrs])
      .setBackground('#14213D').setFontColor('#E7B165').setFontWeight('bold');
    sub.setFrozenRows(1);
    sub.setColumnWidth(1,160); sub.setColumnWidth(2,160); sub.setColumnWidth(3,160);
    sub.setColumnWidth(4,200); sub.setColumnWidth(10,250);
  }

  // Stage (R) / Status (S) dropdowns, sourced from the Settings tab. Safe to
  // reapply anytime — this only constrains future edits, it never touches
  // values already in the sheet, even ones outside the current list.
  const stageOptions  = (getSettingValue('Pipeline Stages') || DEFAULT_PIPELINE_STAGES).split(',').map(s => s.trim()).filter(Boolean);
  const statusOptions = (getSettingValue('Status Options')  || DEFAULT_STATUS_OPTIONS).split(',').map(s => s.trim()).filter(Boolean);

  sub.getRange('R2:R').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(stageOptions, true).setAllowInvalid(false).build()
  );
  sub.getRange('S2:S').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(statusOptions, true).setAllowInvalid(false).build()
  );
  // Wide enough that the longest stage/status names aren't cut off —
  // applied unconditionally (not just on fresh sheets) since it's just
  // presentation, safe to reapply on an existing sheet with live data.
  sub.setColumnWidth(18, 190); // R Stage
  sub.setColumnWidth(19, 140); // S Status

  // ── SETTINGS ── create if missing; otherwise add only the Settings
  // rows that don't already exist yet, leaving every existing key's
  // value exactly as you left it.
  let set = ss.getSheetByName(SHEET_SETTINGS);
  let addedSettings = 0;
  SETTINGS_MEMO_.data = null; // rows may be added below
  if (!set) {
    set = ss.insertSheet(SHEET_SETTINGS);
    set.getRange(1,1,setRows.length,3).setValues(setRows);
    set.getRange(1,1,1,3).setBackground('#14213D').setFontColor('#E7B165').setFontWeight('bold');
    set.setFrozenRows(1);
    set.setColumnWidth(1,220); set.setColumnWidth(2,280); set.setColumnWidth(3,420);
    set.getRange(2,2,setRows.length-1,1).setBackground('#FFF9EE').setFontWeight('bold');
    addedSettings = setRows.length - 1;
  } else {
    const existingKeys = set.getDataRange().getValues().map(r => String(r[0]).trim());
    const missingRows  = setRows.slice(1).filter(row => existingKeys.indexOf(row[0]) === -1);
    if (missingRows.length) {
      const startRow = set.getLastRow() + 1;
      set.getRange(startRow, 1, missingRows.length, 3).setValues(missingRows);
      set.getRange(startRow, 2, missingRows.length, 1).setBackground('#FFF9EE').setFontWeight('bold');
      addedSettings = missingRows.length;
    }
  }

  // ── RECIPIENTS ── create only if missing. On an existing sheet, never
  // touch existing data — but do append any header column that predates
  // this sheet (e.g. "New Lead Alerts"), the same way missing Settings rows
  // get appended. A blank cell under a newly-added column just means that
  // recipient hasn't opted in yet, which is the safe default.
  let rec = ss.getSheetByName(SHEET_RECIPIENTS);
  let addedRecipientCols = 0;
  if (!rec) {
    rec = ss.insertSheet(SHEET_RECIPIENTS);
    rec.getRange(1,1,1,recHdrs.length).setValues([recHdrs])
      .setBackground('#14213D').setFontColor('#E7B165').setFontWeight('bold');
    rec.getRange(2,1,1,recHdrs.length).setValues([['manager@yourorg.com','Manager Name','Yes','Yes','Yes','Yes']]);
    rec.setFrozenRows(1);
    rec.setColumnWidth(1,230); rec.setColumnWidth(2,180);
    [3,4,5,6].forEach(c => rec.setColumnWidth(c,160));
  } else {
    const existingRecHdrs = rec.getRange(1,1,1,rec.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const missingRecHdrs  = recHdrs.filter(h => existingRecHdrs.indexOf(h) === -1);
    if (missingRecHdrs.length) {
      const startCol = rec.getLastColumn() + 1;
      rec.getRange(1, startCol, 1, missingRecHdrs.length).setValues([missingRecHdrs])
        .setBackground('#14213D').setFontColor('#E7B165').setFontWeight('bold');
      missingRecHdrs.forEach((h, i) => rec.setColumnWidth(startCol + i, 160));
      addedRecipientCols = missingRecHdrs.length;
    }
  }

  SpreadsheetApp.getUi().alert(
    'Setup Complete!\n\n' +
    (addedSettings > 0
      ? `Added ${addedSettings} new setting${addedSettings === 1 ? '' : 's'} to the Settings tab. Nothing else was changed — your existing Submissions, Recipients, and Settings values are untouched.\n\n`
      : 'Everything is already up to date — no changes were made.\n\n') +
    (addedRecipientCols > 0
      ? `Added ${addedRecipientCols} new column${addedRecipientCols === 1 ? '' : 's'} to the Recipients tab (e.g. "New Lead Alerts") — existing recipients are opted out by default until you mark "Yes" for whichever ones you want.\n\n`
      : '') +
    'Stage and Status now have dropdowns in the Submissions tab (edit the "Pipeline Stages" / "Status Options" rows in Settings and re-run this to change the choices).\n\n' +
    'Next step: fill in any new Settings rows you want to use, then run "Set Up Report Triggers" and "Create / Update Dashboard" if you haven\'t already.'
  );
}


// ════════════════════════════════════════════════════════════
//  TRIGGER SETUP  (call whenever you change times/timezone)
// ════════════════════════════════════════════════════════════

function setupTriggers() {
  crmGuard_();
  // Replace only the two report triggers. Other triggers (the EFIC Outreach
  // menu, a paused batch email) stay as they are.
  ScriptApp.getProjectTriggers()
    .filter(t => ['sendDailyReport', 'sendWeeklyReport'].indexOf(t.getHandlerFunction()) !== -1)
    .forEach(t => ScriptApp.deleteTrigger(t));

  const tz         = getSettingValue('Timezone')          || 'Europe/Berlin';
  const dailyTime  = getSettingValue('Daily Report Time') || '07:00';
  const weeklyDay  = getSettingValue('Weekly Report Day') || 'Monday';
  const weeklyTime = getSettingValue('Weekly Report Time')|| '08:00';

  const dailyHour  = parseInt(dailyTime.split(':')[0],  10);
  const weeklyHour = parseInt(weeklyTime.split(':')[0], 10);

  const DAY_MAP = {
    Monday:    ScriptApp.WeekDay.MONDAY,
    Tuesday:   ScriptApp.WeekDay.TUESDAY,
    Wednesday: ScriptApp.WeekDay.WEDNESDAY,
    Thursday:  ScriptApp.WeekDay.THURSDAY,
    Friday:    ScriptApp.WeekDay.FRIDAY,
    Saturday:  ScriptApp.WeekDay.SATURDAY,
    Sunday:    ScriptApp.WeekDay.SUNDAY
  };

  // Daily trigger
  ScriptApp.newTrigger('sendDailyReport')
    .timeBased()
    .everyDays(1)
    .atHour(dailyHour)
    .inTimezone(tz)
    .create();

  // Weekly trigger
  ScriptApp.newTrigger('sendWeeklyReport')
    .timeBased()
    .onWeekDay(DAY_MAP[weeklyDay] || ScriptApp.WeekDay.MONDAY)
    .atHour(weeklyHour)
    .inTimezone(tz)
    .create();

  SpreadsheetApp.getUi().alert(
    'Triggers activated!\n\n' +
    '  Daily report:  ' + dailyTime  + ' (' + tz + ')\n' +
    '  Weekly report: ' + weeklyDay  + ' at ' + weeklyTime + ' (' + tz + ')\n\n' +
    'To change the schedule, update the Settings tab then run this again.'
  );
}


// ════════════════════════════════════════════════════════════
//  DASHBOARD  (KPI scorecards + charts, driven off the Submissions
//  tab via computeBreakdowns(). Safe to re-run: setupDashboard()
//  only builds what's missing, refreshDashboard() only rewrites
//  the values charts are bound to, never the chart objects.)
// ════════════════════════════════════════════════════════════

function setupDashboard() {
  crmGuard_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Hidden helper sheet the charts read their data from.
  let data = ss.getSheetByName(SHEET_DASHBOARD_DATA);
  if (!data) {
    data = ss.insertSheet(SHEET_DASHBOARD_DATA);
    data.getRange(1,1,1,26).setValues([[
      'Service','Count','','Source','Count','','Country','Count','','Language',
      'Count','','Comm Method','Count','','Stage','Count','','Date','Leads','','Week','Leads','','Status','Count'
    ]]).setFontWeight('bold');
    data.hideSheet();
  } else {
    // Upgrading an older Dashboard install — backfill only the header cells
    // for whichever newer blocks are missing, leave everything else as-is.
    if (String(data.getRange('V1').getValue()) !== 'Week') {
      data.getRange(1, 22, 1, 2).setValues([['Week', 'Leads']]).setFontWeight('bold');
    }
    if (String(data.getRange('Y1').getValue()) !== 'Status') {
      data.getRange(1, 25, 1, 2).setValues([['Status', 'Count']]).setFontWeight('bold');
    }
  }

  // Visible Dashboard tab: title (once) + scorecards (each added only if
  // missing, so upgrading an existing Dashboard adds just the new ones).
  let dash = ss.getSheetByName(SHEET_DASHBOARD);
  if (!dash) {
    dash = ss.insertSheet(SHEET_DASHBOARD);
    dash.getRange('A1:Q1').merge().setValue('CRM Dashboard')
      .setFontSize(18).setFontWeight('bold').setFontColor(getSettingValue('Primary Color') || '#14213D');
    dash.setRowHeight(1, 30);
  }

  const primary = getSettingValue('Primary Color') || '#14213D';
  const scorecards = [
    ['A2:B2', 'A3:B3', 'Total Leads (All-Time)'],
    ['D2:E2', 'D3:E3', 'New Leads (7 Days)'],
    ['G2:H2', 'G3:H3', 'New Leads (30 Days)'],
    ['J2:K2', 'J3:K3', 'Countries Reached'],
    ['M2:N2', 'M3:N3', 'Active Leads'],
    ['P2:Q2', 'P3:Q3', 'Conversion Rate']
  ];
  scorecards.forEach(function(sc) {
    if (String(dash.getRange(sc[0]).getValue()) === sc[2]) return; // already set up
    dash.getRange(sc[0]).merge().setValue(sc[2])
      .setFontSize(10).setFontColor('#777').setFontWeight('bold');
    dash.getRange(sc[1]).merge().setValue(0)
      .setFontSize(26).setFontWeight('bold').setFontColor(primary);
  });
  // Second row: what needs doing today. Added the same way (only if missing),
  // so an existing Dashboard gets it on the next "Create / Update Dashboard".
  const actionCards = [
    ['A4:B4', 'A5:B5', 'Overdue Follow-Ups'],
    ['D4:E4', 'D5:E5', 'Follow-Ups Next 7 Days'],
    ['G4:H4', 'G5:H5', 'Waiting for First Reply'],
    ['J4:K4', 'J5:K5', 'Leads This Month'],
    ['M4:N4', 'M5:N5', 'Leads Last Month'],
    ['P4:Q4', 'P5:Q5', 'Won (Status Done)']
  ];
  actionCards.forEach(function(sc) {
    if (String(dash.getRange(sc[0]).getValue()) === sc[2]) return; // already set up
    dash.getRange(sc[0]).merge().setValue(sc[2])
      .setFontSize(10).setFontColor('#777').setFontWeight('bold');
    dash.getRange(sc[1]).merge().setValue(0)
      .setFontSize(26).setFontWeight('bold').setFontColor(primary);
  });
  dash.setColumnWidths(1, 17, 90);

  // Scorecards: light boxes, dark numbers; "Overdue" in orange so it stands out.
  scorecards.concat(actionCards).forEach(function(sc) {
    dash.getRange(sc[0]).setBackground('#F3F4F6').setFontColor('#4B5563').setFontSize(10).setFontWeight('bold');
    dash.getRange(sc[1]).setBackground('#F3F4F6').setFontSize(26).setFontWeight('bold')
      .setFontColor(sc[2] === 'Overdue Follow-Ups' ? '#C2410C' : '#111827');
  });
  dash.getRange('A1').setFontColor('#111827').setFontSize(18).setFontWeight('bold');
  dash.getRange('A6').setValue('Source: ' + dashOrgName() + ' client leads (Submissions tab). Updates after every new lead and once a day. ' +
    'To use a chart elsewhere: click it, then the 3 dots, then Download (PNG), or use {{Chart: ...}} in an EFIC Outreach email.')
    .setFontSize(9).setFontStyle('italic').setFontColor('#6B7280');

  // Adds only charts that don't exist yet (matched by title) — safe to
  // call on every run, and it's how new chart types get added to a
  // Dashboard tab that was set up before they existed.
  const failed = buildDashboardCharts(dash, data);

  refreshDashboard();

  SpreadsheetApp.getUi().alert(
    (failed.length ? 'Dashboard updated, but ' + failed.length + ' chart(s) could not be drawn:\n' + failed.join('\n') +
      '\n\nRun "Create / Update Dashboard" once more; it usually works the second time.\n\n' : 'Dashboard ready!\n\n') +
    'Open the "Dashboard" tab for live KPIs and charts. It refreshes automatically after every form submission and once a day — use "Refresh Dashboard Now" to update it on demand.'
  );
}

// ── CHART COLOUR PALETTE  (derived from Primary/Accent Settings so every
//    chart matches your brand instead of Google's default rainbow) ────────
function hexToRgb(hex) {
  hex = hex.replace('#', '');
  return { r: parseInt(hex.substr(0,2),16), g: parseInt(hex.substr(2,2),16), b: parseInt(hex.substr(4,2),16) };
}
function rgbToHex(r, g, b) {
  const clamp = function(v) { return Math.max(0, Math.min(255, Math.round(v))); };
  return '#' + [clamp(r), clamp(g), clamp(b)].map(function(v) { return v.toString(16).padStart(2, '0'); }).join('');
}
function mixColors(hexA, hexB, t) {
  const a = hexToRgb(hexA), b = hexToRgb(hexB);
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}
function lighten(hex, amt) { return mixColors(hex, '#FFFFFF', amt); }
function darken(hex, amt)  { return mixColors(hex, '#000000', amt); }

// A cycle of tints/shades/blends of your two brand colors — enough distinct
// steps for even the biggest pie (Services of Interest, ~11 categories).
function buildChartPalette(primary, accent, count) {
  const steps = [
    primary, accent,
    darken(primary, 0.2),  lighten(accent, 0.3),
    lighten(primary, 0.35), darken(accent, 0.25),
    mixColors(primary, accent, 0.5),
    darken(primary, 0.4),  lighten(accent, 0.55),
    mixColors(primary, accent, 0.25), mixColors(primary, accent, 0.75),
    lighten(primary, 0.55)
  ];
  const palette = [];
  for (let i = 0; i < count; i++) palette.push(steps[i % steps.length]);
  return palette;
}

// Shared by buildDashboardCharts() and refreshDashboard() (which needs it
// to retarget axis ticks whenever the underlying max value changes).
function findChartByTitle(dash, title) {
  const titles = Array.isArray(title) ? title : [title];
  let charts = [];
  try { charts = dash.getCharts(); } catch (e) { return null; }
  for (let t = 0; t < titles.length; t++) {
    for (let i = 0; i < charts.length; i++) {
      try {
        if (charts[i].getOptions().get('title') === titles[t]) return charts[i];
      } catch (e) { /* skip */ }
    }
  }
  return null;
}

// ── DASHBOARD CHARTS: one list, used to build, find and refresh them ──
// Each chart: its own clear colour (the colour only tells charts apart; one
// colour per chart), a title that says what is counted, and older titles so
// an existing Dashboard is updated in place instead of getting doubles.
// All charts are 600px wide, so the same picture fits a 600px email.
const DASH_CHARTS = {
  weekly:    { title: 'New leads per week (last 16 weeks)',         old: ['Submissions Per Week (KW)'],    color: '#2563EB', type: 'COLUMN', range: 'V1:W17', row: 7,  col: 1, h: 300, axis: 'vAxis' },
  daily:     { title: 'New leads per day (last 30 days)',           old: ['Leads Per Day — Last 30 Days'], color: '#2563EB', type: 'COLUMN', range: 'S1:T31', row: 7,  col: 8, h: 300, axis: 'vAxis', noLabels: true },
  pipeline:  { title: 'Active leads by pipeline stage',             old: ['Pipeline Stage'],               color: '#0F766E', type: 'BAR',    range: 'P1:Q16', row: 22, col: 1, h: 320, axis: 'hAxis' },
  status:    { title: 'All leads by status',                        old: ['Status Overview'],              color: '#7C3AED', type: 'BAR',    range: 'Y1:Z16', row: 22, col: 8, h: 320, axis: 'hAxis' },
  services:  { title: 'Services leads asked about',                 old: ['Services of Interest'],         color: '#EA580C', type: 'BAR',    range: 'A1:B16', row: 39, col: 1, h: 340, axis: 'hAxis' },
  sources:   { title: 'How leads found EFIC',                       old: ['Lead Source'],                  color: '#DB2777', type: 'BAR',    range: 'D1:E16', row: 39, col: 8, h: 340, axis: 'hAxis' },
  countries: { title: 'Leads by country (top 10)',                  old: ['Top 10 Countries'],             color: '#16A34A', type: 'BAR',    range: 'G1:H11', row: 57, col: 1, h: 320, axis: 'hAxis' },
  comm:      { title: 'How leads want to be contacted',             old: ['Preferred Communication'],      color: '#0891B2', type: 'BAR',    range: 'M1:N16', row: 57, col: 8, h: 320, axis: 'hAxis' },
  language:  { title: 'Language leads used on the form',            old: ['Form Language Used'],           color: '#B45309', type: 'BAR',    range: 'J1:K16', row: 74, col: 1, h: 300, axis: 'hAxis' }
};
const DASH_CHART_WIDTH = 600;
const SOURCE_LABELS = { social: 'Social Media', website: 'Website', linkedin: 'LinkedIn', whatsapp: 'WhatsApp', referral: 'Referral', other: 'Other' };

function dashOrgName() {
  return getSettingValue('Organisation Name') || 'EFIC Consultancy';
}
function dashChartTitles(key) {
  const c = DASH_CHARTS[key];
  return [c.title].concat(c.old);
}
// Shown under each chart title, so a chart copied into an email or a
// document always says where it comes from and how fresh it is.
function dashCredit(tz) {
  return 'Source: ' + dashOrgName() + ' client leads, ' + Utilities.formatDate(new Date(), tz, 'dd MMM yyyy');
}
function dashAxis(maxValue) {
  // At least 0-3: with only 0 and 1 on the axis, Google ignores these ticks
  // and draws 0.00, 0.25, 0.50 ... (seen on the daily chart with 1 lead a day).
  const max = Math.max(3, Math.ceil(maxValue));
  const step = max <= 10 ? 1 : Math.ceil(max / 10);
  const ticks = [];
  for (let i = 0; i <= max + step - 1; i += step) ticks.push(i);
  return { format: '0', ticks: ticks, viewWindow: { min: 0, max: ticks[ticks.length - 1] },
           gridlines: { color: '#E5E7EB', count: ticks.length }, baselineColor: '#9CA3AF', textStyle: { color: '#374151', fontSize: 11 } };
}

// format:'0' only controls how a tick's number is *displayed* — it doesn't
// move where Charts decides to draw ticks, so 0.5/1.5 kept appearing on
// small ranges regardless. This forces the actual tick positions to be
// whole numbers, recomputed from the live max value on every refresh.
// title: a chart key from DASH_CHARTS (e.g. 'pipeline') or a chart title.
// Also renews the "Source: ..." line with today's date.
function setIntegerAxisTicks(dash, title, axisKey, maxValue) {
  const spec = DASH_CHARTS[title];
  const chart = findChartByTitle(dash, spec ? dashChartTitles(title) : title);
  if (!chart) return;
  const tz = getSettingValue('Timezone') || 'Europe/Berlin';
  dash.updateChart(chart.modify().setOption(axisKey, dashAxis(maxValue)).setOption('subtitle', dashCredit(tz)).build());
}

function buildDashboardCharts(dash, data) {
  const tz = getSettingValue('Timezone') || 'Europe/Berlin';

  // One series per chart: one colour, no legend, the number on each bar,
  // axis from 0, light grid lines, the biggest bar on top (the data is
  // sorted that way), and a "Source: ..." line under the title.
  function applyOptions(builder, spec) {
    const type = Charts.ChartType[spec.type];
    builder
      .setChartType(type)
      .setNumHeaders(1) // row 1 of each block is a label ("Stage","Week",...), not data
      .setOption('title', spec.title)
      .setOption('titleTextStyle', { color: '#111827', fontSize: 15, bold: true })
      .setOption('subtitle', dashCredit(tz))
      .setOption('subtitleTextStyle', { color: '#6B7280', fontSize: 11, italic: true })
      .setOption('width', DASH_CHART_WIDTH)
      .setOption('height', spec.h)
      .setOption('colors', [spec.color])
      .setOption('legend', { position: 'none' })
      .setOption('fontName', 'Arial')
      .setOption('bar', { groupWidth: spec.type === 'BAR' ? '70%' : '75%' })
      .setOption('series', spec.noLabels ? { 0: {} } : { 0: { dataLabel: 'value', dataLabelTextStyle: { color: '#111827', fontSize: 12, bold: true } } })
      .setOption('backgroundColor', '#FFFFFF')
      .setOption(spec.axis, dashAxis(1))
      .setOption(spec.axis === 'vAxis' ? 'hAxis' : 'vAxis', { textStyle: { color: '#111827', fontSize: 12 } });
    if (spec.type === 'COLUMN') {
      builder.setOption('hAxis', { textStyle: { color: '#374151', fontSize: 10 }, slantedText: true, slantedTextAngle: 45, showTextEvery: spec.noLabels ? 3 : 1 });
    }
    return builder;
  }

  // Each Dashboard chart is drawn fresh: the old one (found by its title or
  // an older title, every copy of it) is removed and a new one is added.
  // Changing an old pie chart into a bar chart is refused by Google
  // ("Service Spreadsheets failed"), so it is never changed, only replaced.
  // Charts you made yourself (other titles) are left alone. If one chart
  // fails, the others are still done, and the failed ones are returned.
  const failed = [];
  // Read every chart's title once (each read is a slow call to Google).
  const existing = dash.getCharts().map(function(c) {
    let t = '';
    try { t = c.getOptions().get('title'); } catch (e) { /* no title */ }
    return { chart: c, title: t };
  });
  Object.keys(DASH_CHARTS).forEach(function(key) {
    const spec = DASH_CHARTS[key];
    const titles = dashChartTitles(key);
    try {
      existing.forEach(function(x) {
        if (x.chart && titles.indexOf(x.title) !== -1) { dash.removeChart(x.chart); x.chart = null; }
      });
      dash.insertChart(applyOptions(dash.newChart().addRange(data.getRange(spec.range)), spec).setPosition(spec.row, spec.col, 0, 0).build());
    } catch (e) {
      failed.push(spec.title + ' (' + e.message + ')');
    }
  });
  return failed;
}

// ISO 8601 calendar week ("KW" in German business usage): Monday-start weeks,
// week 1 is the week containing the year's first Thursday. Deliberately not
// using Utilities.formatDate's 'w' pattern — that follows a different
// (locale-dependent) week-numbering rule and can disagree with KW near
// year boundaries.
function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // nearest Thursday
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstThursdayDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstThursdayDayNum + 3);
  const week = 1 + Math.round((d - firstThursday) / (7 * 24 * 3600 * 1000));
  return { isoYear: d.getUTCFullYear(), isoWeek: week };
}

function refreshDashboard() {
  const ss   = SpreadsheetApp.getActiveSpreadsheet();
  const sub  = ss.getSheetByName(SHEET_SUBMISSIONS);
  const data = ss.getSheetByName(SHEET_DASHBOARD_DATA);
  const dash = ss.getSheetByName(SHEET_DASHBOARD);
  if (!sub || !data || !dash) return; // Dashboard not set up yet — run setupDashboard() first

  const tz      = getSettingValue('Timezone') || 'Europe/Berlin';
  const lastRow = sub.getLastRow();
  const rows    = lastRow > 1 ? sub.getRange(2, 1, lastRow - 1, 21).getValues() : [];

  const now = new Date();
  const d7  = new Date(now); d7.setDate(now.getDate() - 7);
  const d30 = new Date(now); d30.setDate(now.getDate() - 30);

  const b = computeBreakdowns(rows);

  // Outcome split, driven by Status (not Stage) — see STATUS_LOST/STATUS_DONE.
  const lostCount  = rows.filter(r => (r[18] || 'New') === STATUS_LOST).length;
  const doneCount  = rows.filter(r => (r[18] || 'New') === STATUS_DONE).length;
  const activeRows = rows.filter(r => {
    const status = r[18] || 'New';
    return status !== STATUS_LOST && status !== STATUS_DONE;
  });
  const conversionPct = (doneCount + lostCount) > 0
    ? Math.round((doneCount / (doneCount + lostCount)) * 100)
    : 0;

  // ── Scorecards ──
  dash.getRange('A3').setValue(rows.length);
  dash.getRange('D3').setValue(rows.filter(r => new Date(r[1]) >= d7).length);
  dash.getRange('G3').setValue(rows.filter(r => new Date(r[1]) >= d30).length);
  dash.getRange('J3').setValue(Object.keys(b.countries).length);
  dash.getRange('M3').setValue(activeRows.length);
  dash.getRange('P3').setValue(conversionPct + '%');

  // ── Category breakdowns, sorted descending, reserved-row blocks cleared
  // first so a category that disappears doesn't leave a stale row behind.
  function writeBlock(startCol, obj, maxRows) {
    const range = data.getRange(2, startCol, maxRows, 2);
    range.clearContent();
    const sorted = Object.entries(obj).sort((x, y) => y[1] - x[1]).slice(0, maxRows);
    if (sorted.length) range.offset(0, 0, sorted.length, 2).setValues(sorted);
  }

  // Re-key an object's counts by a label map (e.g. 'whatsapp' -> 'WhatsApp'),
  // merging any keys that land on the same label.
  function relabel(obj, map) {
    const out = {};
    Object.keys(obj).forEach(function(k) {
      const label = map[k] || k;
      out[label] = (out[label] || 0) + obj[k];
    });
    return out;
  }

  const activeStages = computeBreakdowns(activeRows).stages;

  writeBlock(1,  b.services,    15); // A:B
  writeBlock(4,  relabel(b.sources, SOURCE_LABELS), 15); // D:E
  writeBlock(7,  b.countries,   10); // G:H — top 10 by count
  writeBlock(10, b.languages,   15); // J:K
  writeBlock(13, relabel(b.commMethods, COMM_METHOD_LABELS), 15); // M:N
  // Stage and Status follow your own order from Settings (Stage 1 first,
  // and stages with nobody in them still show as 0), not sorted by size,
  // so the Pipeline chart reads like a pipeline.
  function writeOrdered(startCol, obj, order, maxRows) {
    const range = data.getRange(2, startCol, maxRows, 2);
    range.clearContent();
    const list = order.map(function(k) { return [k, obj[k] || 0]; });
    Object.keys(obj).forEach(function(k) { if (order.indexOf(k) === -1) list.push([k, obj[k]]); });
    const rowsOut = list.slice(0, maxRows);
    if (rowsOut.length) range.offset(0, 0, rowsOut.length, 2).setValues(rowsOut);
  }
  const stageOrder  = (getSettingValue('Pipeline Stages') || DEFAULT_PIPELINE_STAGES).split(',').map(s => s.trim()).filter(Boolean);
  const statusOrder = (getSettingValue('Status Options')  || DEFAULT_STATUS_OPTIONS).split(',').map(s => s.trim()).filter(Boolean);
  writeOrdered(16, activeStages, stageOrder,  15); // P:Q — active pipeline only (excludes Lost/Done)
  writeOrdered(25, b.statuses,   statusOrder, 15); // Y:Z — all-time status overview

  // Whole-number axis ticks, recomputed from today's actual max — see
  // setIntegerAxisTicks() for why format:'0' alone wasn't enough.
  const maxOf = function(obj) {
    const vals = Object.keys(obj).map(function(k) { return obj[k]; });
    return vals.length ? Math.max.apply(null, vals) : 0;
  };
  setIntegerAxisTicks(dash, 'countries', 'hAxis', maxOf(b.countries));
  setIntegerAxisTicks(dash, 'pipeline',  'hAxis', maxOf(activeStages));
  setIntegerAxisTicks(dash, 'status',    'hAxis', maxOf(b.statuses));
  setIntegerAxisTicks(dash, 'services',  'hAxis', maxOf(b.services));
  setIntegerAxisTicks(dash, 'sources',   'hAxis', maxOf(b.sources));
  setIntegerAxisTicks(dash, 'comm',      'hAxis', maxOf(relabel(b.commMethods, COMM_METHOD_LABELS)));
  setIntegerAxisTicks(dash, 'language',  'hAxis', maxOf(b.languages));

  // ── Second row of scorecards: what needs doing ──
  // (only once "Create / Update Dashboard" has added them)
  if (String(dash.getRange('A4').getValue()) === 'Overdue Follow-Ups') {
    const dayKey = function(v) {
      if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      const m = String(v || '').trim().match(/^(\d{4}-\d{2}-\d{2})/);
      return m ? m[1] : '';
    };
    const monthKey = function(v) {
      const d = new Date(v);
      return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM');
    };
    const todayKey = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
    const in7      = new Date(now); in7.setDate(now.getDate() + 7);
    const in7Key   = Utilities.formatDate(in7, tz, 'yyyy-MM-dd');
    let overdue = 0, soon = 0;
    activeRows.forEach(function(r) {
      const k = dayKey(r[12]); // M Follow-Up Date
      if (!k) return;
      if (k < todayKey) overdue++; else if (k <= in7Key) soon++;
    });
    const thisMonth = Utilities.formatDate(now, tz, 'yyyy-MM');
    const prev      = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    const lastMonth = Utilities.formatDate(prev, tz, 'yyyy-MM');
    dash.getRange('A5').setValue(overdue);
    dash.getRange('D5').setValue(soon);
    dash.getRange('G5').setValue(activeRows.filter(r => (r[18] || 'New') === 'New').length);
    dash.getRange('J5').setValue(rows.filter(r => monthKey(r[1]) === thisMonth).length);
    dash.getRange('M5').setValue(rows.filter(r => monthKey(r[1]) === lastMonth).length);
    dash.getRange('P5').setValue(doneCount);
  }
  dash.getRange('A1').setValue(dashOrgName() + '  |  Client Leads Dashboard  |  updated ' + Utilities.formatDate(now, tz, 'dd MMM yyyy, HH:mm'));

  // ── Daily trend, last 30 calendar days ──
  const dayCounts = {};
  rows.forEach(r => {
    const day = Utilities.formatDate(new Date(r[1]), tz, 'yyyy-MM-dd');
    dayCounts[day] = (dayCounts[day] || 0) + 1;
  });
  const trendRows = [];
  for (let i = 29; i >= 0; i--) {
    const d   = new Date(now); d.setDate(now.getDate() - i);
    const key = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    trendRows.push([Utilities.formatDate(d, tz, 'dd MMM'), dayCounts[key] || 0]);
  }
  data.getRange(2, 19, 30, 2).setValues(trendRows); // S:T — always exactly 30 rows
  setIntegerAxisTicks(dash, 'daily', 'vAxis',
    Math.max.apply(null, trendRows.map(function(r) { return r[1]; }).concat([0])));

  // ── Weekly trend by ISO calendar week ("KW"), last 16 weeks ──
  const weekCounts = {};
  rows.forEach(r => {
    const iw  = getISOWeek(new Date(r[1]));
    const key = iw.isoYear + '-' + iw.isoWeek;
    weekCounts[key] = (weekCounts[key] || 0) + 1;
  });
  const weekRows = [];
  for (let i = 15; i >= 0; i--) {
    const anchor = new Date(now); anchor.setDate(now.getDate() - 7 * i);
    const iw    = getISOWeek(anchor);
    const key   = iw.isoYear + '-' + iw.isoWeek;
    const label = 'KW' + iw.isoWeek + " '" + String(iw.isoYear).slice(-2);
    weekRows.push([label, weekCounts[key] || 0]);
  }
  data.getRange(2, 22, 16, 2).setValues(weekRows); // V:W — always exactly 16 rows
  setIntegerAxisTicks(dash, 'weekly', 'vAxis',
    Math.max.apply(null, weekRows.map(function(r) { return r[1]; }).concat([0])));
}


// ════════════════════════════════════════════════════════════
//  MARKETING CAMPAIGN  (Marketing tab)
//  Sends an advertising email to clients at your final pipeline stage
//  (whatever the last entry in "Pipeline Stages" is), in batches sized to
//  whatever's actually left of your daily Gmail send quota — so this is
//  safe to run every day until everyone's been reached, without ever
//  double-sending or guessing at the 100/day limit.
// ════════════════════════════════════════════════════════════

function refreshMarketingList(showAlert) {
  crmGuard_();
  const ss  = SpreadsheetApp.getActiveSpreadsheet();
  const sub = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (!sub) return { added: 0, sheet: null };

  const mktHdrs = ['Client Number', 'Full Name', 'Email', 'Country', 'Unsubscribed (Yes/No)', 'Sent (Yes/No)', 'Date Sent'];
  let mkt = ss.getSheetByName(SHEET_MARKETING);
  if (!mkt) {
    mkt = ss.insertSheet(SHEET_MARKETING);
    mkt.getRange(1, 1, 1, mktHdrs.length).setValues([mktHdrs])
      .setBackground('#14213D').setFontColor('#E7B165').setFontWeight('bold');
    mkt.setFrozenRows(1);
    mkt.setColumnWidth(1, 160); mkt.setColumnWidth(2, 160);
    mkt.setColumnWidth(3, 220); mkt.setColumnWidth(4, 120);
  }

  // "Qualifies for marketing" = sitting at the last configured pipeline
  // stage (Post-Service & Retention, by default) and not marked Lost.
  const stages = (getSettingValue('Pipeline Stages') || DEFAULT_PIPELINE_STAGES).split(',').map(function(s){ return s.trim(); }).filter(Boolean);
  const retentionStage = stages[stages.length - 1];

  const lastSubRow = sub.getLastRow();
  const subRows = lastSubRow > 1 ? sub.getRange(2, 1, lastSubRow - 1, 21).getValues() : [];
  const qualifying = subRows.filter(function(r) {
    return (r[17] || '') === retentionStage && (r[18] || '') !== STATUS_LOST;
  });

  const lastMktRow = mkt.getLastRow();
  const existingIds = lastMktRow > 1
    ? mkt.getRange(2, 1, lastMktRow - 1, 1).getValues().map(function(r){ return String(r[0]).trim(); })
    : [];
  // Same person can submit the form more than once (different Client
  // Numbers, same inbox) — dedupe by email too, so nobody already on the
  // list gets a second row, and one campaign send never reaches them twice.
  const existingEmails = lastMktRow > 1
    ? mkt.getRange(2, 3, lastMktRow - 1, 1).getValues().map(function(r){ return String(r[0]).trim().toLowerCase(); })
    : [];

  // Only ever appends newly-qualifying clients — never touches a row
  // that's already here, so Unsubscribed/Sent flags you've set are safe.
  const seenEmailsThisRun = {};
  const newRows = [];
  qualifying.forEach(function(r) {
    const clientId = String(r[0]).trim();
    const email     = String(r[3]).trim().toLowerCase();
    if (existingIds.indexOf(clientId) !== -1) return;      // already on the list under this Client Number
    if (email && existingEmails.indexOf(email) !== -1) return; // already on the list under a different submission
    if (email && seenEmailsThisRun[email]) return;          // duplicate within this same batch of new qualifiers
    if (email) seenEmailsThisRun[email] = true;
    newRows.push([r[0], r[2], r[3], r[6], 'No', 'No', '']);
  });

  if (newRows.length) {
    mkt.getRange(mkt.getLastRow() + 1, 1, newRows.length, mktHdrs.length).setValues(newRows);
  }

  const yesNo = SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build();
  mkt.getRange('E2:E').setDataValidation(yesNo); // Unsubscribed
  mkt.getRange('F2:F').setDataValidation(yesNo); // Sent

  if (showAlert) {
    SpreadsheetApp.getUi().alert(
      'Marketing List Updated\n\n' +
      `Added ${newRows.length} new client${newRows.length === 1 ? '' : 's'} at "${retentionStage}".\n` +
      `${mkt.getLastRow() - 1} total on the list.`
    );
  }

  return { added: newRows.length, sheet: mkt };
}

function refreshMarketingListMenu() {
  crmGuard_();
  refreshMarketingList(true);
}

// Sends exactly one email so you can see what the Marketing Email
// Subject/Body actually look like once wrapped in the branded letterhead —
// deliberately separate from sendMarketingBatch() so previewing it never
// touches the real Marketing list, sent counts, unsubscribes, or Gmail's
// daily send quota tracking used by the real campaign.
function sendMarketingTestEmail() {
  crmGuard_();
  const ui = SpreadsheetApp.getUi();
  const subjectTemplate = getSettingValue('Marketing Email Subject');
  const bodyTemplate    = getSettingValue('Marketing Email Body');
  if (!subjectTemplate || !bodyTemplate) {
    ui.alert('Marketing email not set up yet.\n\nFill in "Marketing Email Subject" and "Marketing Email Body" on the Settings tab first, then run this again.');
    return;
  }

  const override = getSettingValue('Test Mode Email Override');
  const resp = ui.prompt(
    'Preview the marketing email',
    override
      ? `Enter an email address to send the preview to, or leave blank to use your Test Mode Override (${override}):`
      : 'Enter an email address to send the preview to:',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;

  const testAddress = resp.getResponseText().trim() || override;
  if (!testAddress) {
    ui.alert('No address entered and no Test Mode Override set in Settings — cancelled.');
    return;
  }

  const brand = getEmailBranding();
  const sampleName = 'Alex Sample'; // a stand-in — real sends use each client's actual Full Name
  // {{Name}} swapped the same way sendMarketingBatch() does it, so the
  // preview matches a real send exactly.
  const subject  = `[PREVIEW] ${subjectTemplate.split('{{Name}}').join(sampleName)}`;
  const bodyHtml = wrapEmail(`<div style="padding:32px 30px;">${bodyTemplate.split('{{Name}}').join(sampleName)}</div>`, brand, 600);

  GmailApp.sendEmail(testAddress, subject, '', { htmlBody: bodyHtml, name: brand.orgName });

  ui.alert(`Preview sent to ${testAddress}.\n\nYour real Marketing list, sent counts, and quota tracking were not touched.`);
}

function sendMarketingBatch() {
  crmGuard_();
  const result = refreshMarketingList(false); // always current before sending — never a stale list; its own alert covers the outcome
  const mkt = result.sheet;
  if (!mkt) { SpreadsheetApp.getUi().alert('Submissions sheet not found. Run "Create / Update Sheet Structure" first.'); return; }

  const subject     = getSettingValue('Marketing Email Subject');
  const bodyTemplate = getSettingValue('Marketing Email Body');
  if (!subject || !bodyTemplate) {
    SpreadsheetApp.getUi().alert(
      'Marketing email not set up yet.\n\n' +
      'Fill in "Marketing Email Subject" and "Marketing Email Body" on the Settings tab first, then run this again.'
    );
    return;
  }

  const lastRow = mkt.getLastRow();
  if (lastRow < 2) {
    SpreadsheetApp.getUi().alert('No clients qualify yet — nobody is currently at your final pipeline stage.');
    return;
  }

  const brand = getEmailBranding();
  const rows  = mkt.getRange(2, 1, lastRow - 1, 7).getValues();

  let remainingQuota = MailApp.getRemainingDailyQuota();
  let sentCount = 0, unsentCount = 0, unsubCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const name         = rows[i][1];
    const email        = rows[i][2];
    const unsubscribed = String(rows[i][4]).trim() === 'Yes';
    const alreadySent  = String(rows[i][5]).trim() === 'Yes';

    if (alreadySent) continue;
    if (unsubscribed) { unsubCount++; continue; }
    if (!email) continue;
    if (remainingQuota <= 0) { unsentCount++; continue; }

    // {{Name}} is swapped for this client's Full Name wherever it appears —
    // in the subject line too, not just the body.
    const personalizedSubject = subject.split('{{Name}}').join(name || 'Valued Client');
    const personalizedBody    = bodyTemplate.split('{{Name}}').join(name || 'Valued Client');
    const html = wrapEmail(`<div style="padding:32px 30px;">${personalizedBody}</div>`, brand, 600);

    try {
      sendEmailSafe_(email, personalizedSubject, '', { htmlBody: html, name: brand.orgName });
      // Tagged immediately after THIS send succeeds — not batched at the
      // end — so an interruption partway through never loses track or
      // risks a double-send on the next run.
      mkt.getRange(i + 2, 6, 1, 2).setValues([['Yes', new Date()]]);
      sentCount++;
      remainingQuota--;
    } catch (err) {
      console.error(`Failed to send to ${email}: ${err.message}`);
      unsentCount++;
    }
  }

  SpreadsheetApp.getUi().alert(
    'Marketing Campaign Batch\n\n' +
    `Sent: ${sentCount}\n` +
    (unsubCount ? `Skipped (unsubscribed): ${unsubCount}\n` : '') +
    (unsentCount > 0
      ? `Remaining to reach: ${unsentCount}. Run this again ${remainingQuota <= 0 ? 'tomorrow, once your daily send quota resets' : 'to continue'}.`
      : 'Everyone on the list has now been sent this campaign.')
  );
}

function resetMarketingCampaign() {
  crmGuard_();
  const mkt = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MARKETING);
  if (!mkt || mkt.getLastRow() < 2) {
    SpreadsheetApp.getUi().alert('No marketing list to reset yet — run "Create / Update Marketing List" first.');
    return;
  }
  const n = mkt.getLastRow() - 1;
  mkt.getRange(2, 7, n, 1).clearContent();  // Date Sent
  mkt.getRange(2, 6, n, 1).setValue('No');  // Sent (Yes/No) -> No
  SpreadsheetApp.getUi().alert(
    'Campaign reset — everyone on the Marketing list is marked unsent again.\n\n' +
    'Unsubscribed flags were left untouched, so anyone who opted out stays opted out.'
  );
}


// ════════════════════════════════════════════════════════════
//  CLIENT DOCUMENTS  (Offer, Invoice, and any future document type)
//  One shared core — copy template → fill {{tokens}} → export PDF →
//  save a record copy → email — so each document type is just a config
//  object (which template, which tokens, which folder), not a rebuild.
// ════════════════════════════════════════════════════════════

// The Drive folder a document type's generated files get saved to,
// created next to the spreadsheet itself the first time it's needed.
function getOrCreateGeneratedDocsFolder(folderName) {
  crmGuard_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const parents = DriveApp.getFileById(ss.getId()).getParents();
  const root = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  const existing = root.getFoldersByName(folderName);
  if (existing.hasNext()) return existing.next();
  return root.createFolder(folderName);
}

// replaceText's replacement string treats \ and $ specially (regex
// backreferences) — escape both so a literal $ in, say, a company name or
// amount can't corrupt the output or throw.
function escapeReplacement(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/\$/g, '\\$');
}

// replaceText's SEARCH pattern is a regex too — a token whose header text
// contains regex-special characters (e.g. a column called "Amount (USD)")
// would otherwise be misread as a regex, not matched literally.
function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// config: {
//   docLabel            — e.g. 'Offer' / 'Invoice' / 'Follow-Up' — used in filenames, folder name, and messages
//   templateSettingKey  — Settings key holding the template Doc ID. Omit this
//                          entirely for a document type that's just an email
//                          with no attachment (e.g. a follow-up notice) —
//                          the copy/PDF/Drive steps are skipped automatically.
//   emailSubjectSettingKey / emailBodySettingKey — Settings keys for the covering email
//   defaultEmailSubject / defaultEmailBody       — fallback if those Settings rows are blank
//   buildTokens(rowData, byHeader, brand) — optional; returns { tokens: {...}, reference: 'string used in filenames' }.
//     Every Submissions column is already available automatically as a token
//     named after its exact header text (e.g. a "Payment Status" column
//     becomes {{Payment Status}}), plus a few friendly aliases
//     ({{OrgName}}, {{ClientName}}, {{Company}}, {{Country}}, {{Services}},
//     {{DescribeNeeds}}) — buildTokens only needs to add whatever's specific
//     to that document type (a reference number, a due date, etc).
// }
function generateAndSendClientDocument(config) {
  crmGuard_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const activeSheet = ss.getActiveSheet();
  if (activeSheet.getName() !== SHEET_SUBMISSIONS) {
    SpreadsheetApp.getUi().alert('Click on a client\'s row in the Submissions tab first, then run this again.');
    return;
  }

  // These documents are inherently per-client (different amount, different
  // services) — deliberately generate one at a time rather than silently
  // acting on just whichever row happens to be "active" in a multi-row
  // selection, which could send the wrong document to the wrong client.
  const rangeList = activeSheet.getActiveRangeList();
  const selectedRanges = rangeList ? rangeList.getRanges() : [];
  let rowsSelected = 0;
  selectedRanges.forEach(function(r) { rowsSelected += r.getNumRows(); });
  if (rowsSelected > 1) {
    SpreadsheetApp.getUi().alert(
      `You have ${rowsSelected} rows selected. This generates one ${config.docLabel.toLowerCase()} at a time, on purpose — ` +
      'click into a single client\'s row, then run this again.'
    );
    return;
  }

  const row = activeSheet.getActiveCell().getRow();
  if (row < 2) {
    SpreadsheetApp.getUi().alert('That\'s the header row — click on an actual client\'s row first.');
    return;
  }

  let templateId = null;
  if (config.templateSettingKey) {
    templateId = getSettingValue(config.templateSettingKey);
    if (!templateId) {
      SpreadsheetApp.getUi().alert(`No ${config.docLabel.toLowerCase()} template set up yet. Run "Create Starter ${config.docLabel} Template" from the menu first.`);
      return;
    }
  }

  const lastCol = activeSheet.getLastColumn();
  const headers = activeSheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const rowData = activeSheet.getRange(row, 1, 1, lastCol).getValues()[0];
  // Looked up by header name (not a fixed column index) so this keeps
  // working regardless of where Quoted Amount/Currency happen to sit —
  // including columns added by hand, beyond this project's own schema.
  function byHeader(name) {
    const idx = headers.indexOf(name);
    return idx === -1 ? '' : rowData[idx];
  }

  const email = rowData[3];
  if (!email) {
    SpreadsheetApp.getUi().alert(`This client has no email address on file — can't send a ${config.docLabel.toLowerCase()}.`);
    return;
  }

  const brand = getEmailBranding();

  // Every column is automatically usable as a token, named after its exact
  // header text (e.g. a "Payment Status" column becomes {{Payment Status}}) —
  // so any column, including ones added by hand later, works in any
  // template without a code change.
  const genericTokens = {};
  headers.forEach(function(h, i) {
    const label = String(h || '').trim();
    if (!label) return;
    const val = rowData[i];
    genericTokens['{{' + label + '}}'] = (val === undefined || val === null) ? '' : String(val);
  });

  // A handful of friendlier aliases for the fields used most often, layered
  // on top — e.g. {{ClientName}} instead of {{Full Name}}.
  const friendlyTokens = {
    '{{OrgName}}':        brand.orgName,
    '{{ClientName}}':     rowData[2]  || 'Valued Client',
    '{{Company}}':        rowData[5]  || '',
    '{{Country}}':        rowData[6]  || '',
    '{{Services}}':       rowData[9]  || '',
    '{{DescribeNeeds}}':  rowData[10] || ''
  };

  const built = config.buildTokens ? config.buildTokens(rowData, byHeader, brand) : {};
  const tokens = Object.assign({}, genericTokens, friendlyTokens, built.tokens || {});
  const reference = built.reference || rowData[0];

  function fillTokens(str) {
    let out = str;
    Object.keys(tokens).forEach(function(key) { out = out.split(key).join(tokens[key]); });
    return out;
  }

  let pdfBlob = null;
  if (templateId) {
    // 1. Copy the template and fill in this client's data.
    const templateFile = DriveApp.getFileById(templateId);
    const copy = templateFile.makeCopy(`${config.docLabel} — ${reference} — ${tokens['{{ClientName}}']}`);
    const doc = DocumentApp.openById(copy.getId());
    const docBody = doc.getBody();
    Object.keys(tokens).forEach(function(key) {
      docBody.replaceText(escapeRegex(key), escapeReplacement(tokens[key]));
    });
    doc.saveAndClose();

    // 2. Export as PDF, file both the Doc and the PDF for records.
    const folder = getOrCreateGeneratedDocsFolder(`Generated ${config.docLabel}s`);
    pdfBlob = DriveApp.getFileById(copy.getId()).getAs('application/pdf').setName(`${config.docLabel}-${reference}.pdf`);
    DriveApp.getFileById(copy.getId()).moveTo(folder);
    folder.createFile(pdfBlob);
  }

  // 3. Email it (with the generated document attached, if there is one).
  const subjectTemplate = getSettingValue(config.emailSubjectSettingKey) || config.defaultEmailSubject;
  const bodyTemplate     = getSettingValue(config.emailBodySettingKey)   || config.defaultEmailBody;
  const subject = fillTokens(subjectTemplate);
  const emailHtml = wrapEmail(`<div style="padding:32px 30px;">${fillTokens(bodyTemplate)}</div>`, brand, 600);

  const emailOptions = { htmlBody: emailHtml, name: brand.orgName };
  if (pdfBlob) emailOptions.attachments = [pdfBlob];
  sendEmailSafe_(email, subject, '', emailOptions);

  // Document-type-specific bookkeeping that should only happen once the
  // email has actually gone out (e.g. Invoice logs itself and voids
  // whatever it superseded) — optional, most document types won't need it.
  if (config.afterSuccess) {
    config.afterSuccess(tokens, reference, rowData);
  }

  SpreadsheetApp.getUi().alert(
    `${config.docLabel} sent to ${tokens['{{ClientName}}']} (${email}).` +
    (pdfBlob ? `\n\nSaved to the "Generated ${config.docLabel}s" Drive folder for your records.` : '')
  );
}


// ── OFFER ──────────────────────────────────────────────────────

function createStarterOfferTemplate() {
  crmGuard_();
  const existingId = getSettingValue('Offer Template Doc ID');
  if (existingId) {
    const ui = SpreadsheetApp.getUi();
    const resp = ui.alert(
      'Replace existing template?',
      'An offer template is already set up. Creating a new one will replace the Settings link to it (your old template file stays in Drive, just won\'t be used anymore). Continue?',
      ui.ButtonSet.YES_NO
    );
    if (resp !== ui.Button.YES) return;
  }

  const brand = getEmailBranding();
  const doc  = DocumentApp.create(`${brand.orgName} — Offer Template`);
  const body = doc.getBody();
  body.clear();

  body.appendParagraph(brand.orgName).setHeading(DocumentApp.ParagraphHeading.TITLE);
  body.appendParagraph('Offer Reference: {{OfferReference}}');
  body.appendParagraph('Date: {{OfferDate}}');
  body.appendParagraph('');
  body.appendParagraph('Prepared for:');
  body.appendParagraph('{{ClientName}}');
  body.appendParagraph('{{Company}}');
  body.appendParagraph('{{Country}}');
  body.appendParagraph('');
  body.appendParagraph('Offer Details').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph('Thank you for your interest in {{OrgName}}. Based on your enquiry, we are pleased to offer the following:');
  body.appendParagraph('');
  body.appendParagraph('Services: {{Services}}');
  body.appendParagraph('Details: {{DescribeNeeds}}');
  body.appendParagraph('Quoted Amount: {{QuotedAmount}} {{Currency}}');
  body.appendParagraph('');
  body.appendParagraph('This offer is valid until {{ValidUntil}}.');
  body.appendParagraph('');
  body.appendParagraph('We look forward to working with you.');
  body.appendParagraph('');
  body.appendParagraph(brand.orgName);
  doc.saveAndClose();

  // Move it next to the spreadsheet for tidiness rather than leaving it in
  // Drive's root.
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const parents = DriveApp.getFileById(ss.getId()).getParents();
  if (parents.hasNext()) {
    DriveApp.getFileById(doc.getId()).moveTo(parents.next());
  }

  setSettingValue('Offer Template Doc ID', doc.getId());

  SpreadsheetApp.getUi().alert(
    'Starter offer template created!\n\n' +
    `Find it in the same Drive folder as this spreadsheet: "${doc.getName()}"\n\n` +
    'Open it and restyle it however you like — logo, colors, layout, extra terms — just keep the {{...}} placeholders somewhere in the text. They get swapped for each client\'s real data when an offer is generated. The Settings tab now points at this template automatically.'
  );
}

function generateOfferForSelectedClient() {
  crmGuard_();
  generateAndSendClientDocument({
    docLabel: 'Offer',
    templateSettingKey: 'Offer Template Doc ID',
    emailSubjectSettingKey: 'Offer Email Subject',
    emailBodySettingKey: 'Offer Email Body',
    defaultEmailSubject: 'Your Offer from {{OrgName}} — Reference {{OfferReference}}',
    defaultEmailBody: 'Dear {{ClientName}},<br><br>Please find attached our offer for your review. This offer is valid until {{ValidUntil}}.<br><br>Warm regards,<br>{{OrgName}}',
    buildTokens: function(rowData, byHeader, brand) {
      const tz = getSettingValue('Timezone') || 'Europe/Berlin';
      const validityDays = parseInt(getSettingValue('Offer Validity Days'), 10) || 14;
      const today = new Date();
      const validUntil = new Date(today);
      validUntil.setDate(today.getDate() + validityDays);
      const clientNumber = rowData[0];
      const quotedAmount = byHeader('Quoted Amount');

      return {
        reference: clientNumber,
        tokens: {
          '{{OrgName}}':        brand.orgName,
          '{{ClientName}}':     rowData[2] || 'Valued Client',
          '{{Company}}':        rowData[5] || '',
          '{{Country}}':        rowData[6] || '',
          '{{OfferReference}}': clientNumber,
          '{{OfferDate}}':      Utilities.formatDate(today, tz, 'dd MMMM yyyy'),
          '{{ValidUntil}}':     Utilities.formatDate(validUntil, tz, 'dd MMMM yyyy'),
          '{{Services}}':       rowData[9] || '',
          '{{DescribeNeeds}}':  rowData[10] || '',
          '{{QuotedAmount}}':   quotedAmount !== '' ? String(quotedAmount) : '',
          '{{Currency}}':       byHeader('Currency') || ''
        }
      };
    }
  });
}


// ── INVOICE LOG  (tracks Active vs Voided so a corrected invoice never
//    leaves two "real-looking" invoices with different amounts floating
//    around — auto-creates itself the first time an invoice is sent) ──

const SHEET_INVOICE_LOG = 'Invoice Log';

function getOrCreateInvoiceLogSheet() {
  crmGuard_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_INVOICE_LOG);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_INVOICE_LOG);
    const hdrs = ['Invoice Number', 'Client Number', 'Client Name', 'Amount', 'Currency', 'Date Issued', 'Status'];
    sheet.getRange(1, 1, 1, hdrs.length).setValues([hdrs])
      .setBackground('#14213D').setFontColor('#FFFFFF').setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Read-only — is there a currently-Active invoice already logged for this
// client? Used to build the "this corrects invoice X" note BEFORE sending,
// without voiding anything until the new invoice has actually gone out.
function getActiveInvoiceForClient(clientNumber) {
  crmGuard_();
  const sheet = getOrCreateInvoiceLogSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const rows = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][1]).trim() === String(clientNumber).trim() && String(rows[i][6]).trim() === 'Active') {
      return { number: rows[i][0], date: rows[i][5], row: i + 2 };
    }
  }
  return null;
}

// Called only after the new invoice has actually been emailed successfully
// — voids whatever was previously Active for this client, then logs the
// new one as Active. Never runs on a failed send, so the log can't drift
// out of sync with what clients actually received.
function logInvoiceAndVoidPrevious(invoiceNumber, clientNumber, clientName, amount, currency, dateIssued) {
  crmGuard_();
  const sheet = getOrCreateInvoiceLogSheet();
  const prior = getActiveInvoiceForClient(clientNumber);
  if (prior) {
    sheet.getRange(prior.row, 7).setValue('Voided');
  }
  sheet.appendRow([invoiceNumber, clientNumber, clientName, amount, currency, dateIssued, 'Active']);
}


// ── INVOICE ────────────────────────────────────────────────────

function createStarterInvoiceTemplate() {
  crmGuard_();
  const existingId = getSettingValue('Invoice Template Doc ID');
  if (existingId) {
    const ui = SpreadsheetApp.getUi();
    const resp = ui.alert(
      'Replace existing template?',
      'An invoice template is already set up. Creating a new one will replace the Settings link to it (your old template file stays in Drive, just won\'t be used anymore). Continue?',
      ui.ButtonSet.YES_NO
    );
    if (resp !== ui.Button.YES) return;
  }

  const brand = getEmailBranding();
  const doc  = DocumentApp.create(`${brand.orgName} — Invoice Template`);
  const body = doc.getBody();
  body.clear();

  body.appendParagraph(brand.orgName).setHeading(DocumentApp.ParagraphHeading.TITLE);
  body.appendParagraph('Invoice No.: {{InvoiceNumber}}');
  body.appendParagraph('Invoice Date: {{InvoiceDate}}');
  body.appendParagraph('Due Date: {{DueDate}}');
  body.appendParagraph('');
  body.appendParagraph('Bill To:');
  body.appendParagraph('{{ClientName}}');
  body.appendParagraph('{{Company}}');
  body.appendParagraph('{{Country}}');
  body.appendParagraph('');
  body.appendParagraph('Invoice Details').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph('Services: {{Services}}');
  body.appendParagraph('Details: {{DescribeNeeds}}');
  body.appendParagraph('Amount Due: {{AmountDue}} {{Currency}}');
  body.appendParagraph('');
  body.appendParagraph('Payment Instructions').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph('Bank: {{BankName}}');
  body.appendParagraph('Account Name: {{BankAccountName}}');
  body.appendParagraph('Account Number: {{BankAccountNumber}}');
  body.appendParagraph('Sort Code: {{BankSortCode}}');
  body.appendParagraph('IBAN: {{BankIBAN}}');
  body.appendParagraph('BIC / SWIFT: {{BankBIC}}');
  body.appendParagraph('');
  body.appendParagraph('Company Reg. No: {{CompanyRegNumber}}   ·   VAT: {{VATNumber}}');
  body.appendParagraph('');
  body.appendParagraph(brand.orgName);
  doc.saveAndClose();

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const parents = DriveApp.getFileById(ss.getId()).getParents();
  if (parents.hasNext()) {
    DriveApp.getFileById(doc.getId()).moveTo(parents.next());
  }

  setSettingValue('Invoice Template Doc ID', doc.getId());

  SpreadsheetApp.getUi().alert(
    'Starter invoice template created!\n\n' +
    `Find it in the same Drive folder as this spreadsheet: "${doc.getName()}"\n\n` +
    'Open it and restyle it however you like — just keep the {{...}} placeholders somewhere in the text. The Settings tab now points at this template automatically.'
  );
}

function generateInvoiceForSelectedClient() {
  crmGuard_();
  generateAndSendClientDocument({
    docLabel: 'Invoice',
    templateSettingKey: 'Invoice Template Doc ID',
    emailSubjectSettingKey: 'Invoice Email Subject',
    emailBodySettingKey: 'Invoice Email Body',
    defaultEmailSubject: 'Invoice from {{OrgName}} — {{InvoiceNumber}}',
    defaultEmailBody: 'Dear {{ClientName}},<br><br>{{CorrectionNote}}Please find attached invoice {{InvoiceNumber}} for {{AmountDue}} {{Currency}}, due by {{DueDate}}.<br><br>Payment details are included in the attached invoice.<br><br>Warm regards,<br>{{OrgName}}',
    buildTokens: function(rowData, byHeader, brand) {
      const tz = getSettingValue('Timezone') || 'Europe/Berlin';
      const termsDays = parseInt(getSettingValue('Invoice Payment Terms Days'), 10) || 14;
      const prefix = getSettingValue('Invoice Number Prefix') || 'INV';
      const today = new Date();
      const dueDate = new Date(today);
      dueDate.setDate(today.getDate() + termsDays);
      // A fresh timestamp taken right now — not the Client Number reused —
      // so a second invoice for the same client later gets its own number,
      // and the number reflects when this invoice was actually issued.
      const invoiceNumber = `${prefix}-${Utilities.formatDate(today, tz, 'yyyyMMdd-HHmmss')}`;
      const bank = brand.banks[0] || {};
      const amountDue = byHeader('Quoted Amount');
      const clientNumber = rowData[0];

      // If this client already has an Active invoice logged, this one is a
      // correction — say so explicitly, naming the real old number, so the
      // client never has two "live-looking" invoices with no way to tell
      // which one to pay.
      const priorInvoice = getActiveInvoiceForClient(clientNumber);
      const correctionNote = priorInvoice
        ? `This corrects and replaces invoice ${priorInvoice.number}, issued ${priorInvoice.date}, which is now void — please disregard the previous invoice and use this one.<br><br>`
        : '';

      return {
        reference: invoiceNumber,
        tokens: {
          '{{OrgName}}':           brand.orgName,
          '{{ClientName}}':        rowData[2] || 'Valued Client',
          '{{Company}}':           rowData[5] || '',
          '{{Country}}':           rowData[6] || '',
          '{{InvoiceNumber}}':     invoiceNumber,
          '{{InvoiceDate}}':       Utilities.formatDate(today, tz, 'dd MMMM yyyy'),
          '{{DueDate}}':           Utilities.formatDate(dueDate, tz, 'dd MMMM yyyy'),
          '{{Services}}':          rowData[9] || '',
          '{{DescribeNeeds}}':     rowData[10] || '',
          '{{AmountDue}}':         amountDue !== '' ? String(amountDue) : '',
          '{{Currency}}':          byHeader('Currency') || '',
          '{{BankName}}':          bank.name || '',
          '{{BankAccountName}}':   bank.accountName || '',
          '{{BankAccountNumber}}': bank.accountNumber || '',
          '{{BankSortCode}}':      bank.sortCode || '',
          '{{BankIBAN}}':          bank.iban || '',
          '{{BankBIC}}':           bank.bic || '',
          '{{CompanyRegNumber}}':  brand.legal.regNumber || '',
          '{{VATNumber}}':         brand.legal.vat || '',
          '{{CorrectionNote}}':    correctionNote
        }
      };
    },
    afterSuccess: function(tokens, reference, rowData) {
      // Only runs once the email has actually been sent successfully —
      // voids whatever was previously Active for this client, then logs
      // this invoice as the new Active one. `reference` is the invoice
      // number itself; `rowData[0]` is the Client Number from Submissions.
      logInvoiceAndVoidPrevious(
        reference,
        rowData[0],
        tokens['{{ClientName}}'],
        tokens['{{AmountDue}}'],
        tokens['{{Currency}}'],
        tokens['{{InvoiceDate}}']
      );
    }
  });
}


// ── FOLLOW-UP NOTIFICATION ────────────────────────────────────
// A plain email (no attachment) giving a selected client a status preview —
// current Stage, and whatever else you want to tell them — for when they've
// gone quiet. Reuses the same shared core as Offer/Invoice, just without a
// templateSettingKey, so the copy/PDF/Drive steps are skipped and it just
// sends the Settings-tab email straight away.
function sendFollowUpNotificationToSelectedClient() {
  crmGuard_();
  generateAndSendClientDocument({
    docLabel: 'Follow-Up',
    emailSubjectSettingKey: 'Follow-Up Email Subject',
    emailBodySettingKey: 'Follow-Up Email Body',
    defaultEmailSubject: 'Following up on your enquiry — {{OrgName}}',
    defaultEmailBody: 'Dear {{ClientName}},<br><br>We wanted to check in on your enquiry with {{OrgName}}. Current Stage: {{Stage}}.<br><br>Warm regards,<br>{{OrgName}}'
  });
}


// ════════════════════════════════════════════════════════════
//  SPREADSHEET MENU  (appears when the sheet is opened)
// ════════════════════════════════════════════════════════════

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('CRM Setup')
    .addItem('1. Create / Update Sheet Structure', 'setupSpreadsheet')
    .addItem('2. Set Up Report Triggers',   'setupTriggers')
    .addItem('3. Create / Update Dashboard', 'setupDashboard')
    .addSeparator()
    .addItem('Send Daily Report Now (Test)',  'sendDailyReport')
    .addItem('Send Weekly Report Now (Test)', 'sendWeeklyReport')
    .addItem('Refresh Dashboard Now', 'refreshDashboard')
    .addSeparator()
    .addItem('Create / Update Marketing List', 'refreshMarketingListMenu')
    .addItem('Preview Marketing Email (Test Send)', 'sendMarketingTestEmail')
    .addItem('Send Marketing Campaign Batch',  'sendMarketingBatch')
    .addItem('Reset Marketing Campaign',       'resetMarketingCampaign')
    .addSeparator()
    .addItem('Create Starter Offer Template',        'createStarterOfferTemplate')
    .addItem('Generate & Send Offer for Selected Client', 'generateOfferForSelectedClient')
    .addSeparator()
    .addItem('Create Starter Invoice Template',        'createStarterInvoiceTemplate')
    .addItem('Generate & Send Invoice for Selected Client', 'generateInvoiceForSelectedClient')
    .addSeparator()
    .addItem('Send Follow-Up Notification to Selected Client', 'sendFollowUpNotificationToSelectedClient')
    .addToUi();
}
