// ════════════════════════════════════════════════════════════
//  EFIC CRM — ALL IN ONE FILE
//  Your Code.gs, the Website Bridge and EFIC Outreach together, so
//  there is only one file to paste.
//
//  HOW TO PUT IT IN (once):
//    1. Apps Script editor: open Code.gs, select everything, delete it,
//       paste this whole file, Save.
//    2. Delete the files WebsiteBridge.gs and Outreach.gs: click the 3
//       dots next to each one → Delete. (They are inside this file now.
//       If they stay, the project has everything twice and stops working.)
//    3. Keep Index.html exactly as it is.
//    4. Deploy → Manage deployments → pencil (Edit) → Version: New
//       version → Deploy. Your website link stays the same.
//
//  Built from client-interest/apps-script by build_onefile.py.
// ════════════════════════════════════════════════════════════




// ████████████████████████████████████████████████████████████
//  PART: YOUR CRM (was Code.gs)
// ████████████████████████████████████████████████████████████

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


// ████████████████████████████████████████████████████████████
//  PART: WEBSITE BRIDGE (was WebsiteBridge.gs)
// ████████████████████████████████████████████████████████████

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


// ████████████████████████████████████████████████████████████
//  PART: EFIC OUTREACH (was Outreach.gs)
// ████████████████████████████████████████████████████████████

// ════════════════════════════════════════════════════════════
//  EFIC OUTREACH  (file: Outreach.gs)
//
//  Adds to your Client Leads CRM, without changing how Code.gs works:
//   • Contacts tab   — potential clients who have not filled in the form
//                      yet (school friends, people you met, LinkedIn ...).
//                      Menu "Add a Contact" opens a form, so no typing in the tab.
//   • Batch emails   — one window: choose the kind of email (news, video,
//                      payment reminder), who gets it (leads by stage and
//                      status, contacts by group), write it once per
//                      language or let Google translate it, preview it,
//                      send a test to yourself, then send.
//   • Tokens         — {{Any Column Heading}} puts in that person's value,
//                      also for columns you add yourself.
//   • Languages      — each person gets the version in their language
//                      (form language, or the Contacts "Language" column).
//   • Daily limit    — when Gmail's daily limit is reached, the batch
//                      pauses, emails you, and carries on by itself when
//                      Gmail allows more (checked every hour) until everyone
//                      has it. You can also schedule a start time.
//   • Unsubscribe    — every newsletter has an Unsubscribe link. Replies to
//                      it land on the "Do Not Email" tab automatically.
//   • Email Log      — who got which email and when. Nobody gets the same
//                      campaign twice.
//   • Today tab      — follow-ups due or overdue, new leads nobody has
//                      contacted yet, and your email numbers.
//
//  HOW TO ADD OR UPDATE IT:
//   1. Extensions → Apps Script → open (or create with "+" → Script) the
//      file Outreach → select everything → paste this whole file → Save.
//   2. At the top, pick the function "setupOutreach" → Run → allow access.
//   3. Reload the Sheet. The menu "EFIC Outreach" is next to "CRM Setup".
//  No new deployment is needed: the website form is not affected.
//
//  NOTE: with an older Code.gs, "CRM Setup → 2. Set Up Report Triggers"
//  removes ALL triggers, including the one that shows the EFIC Outreach
//  menu (the new Code.gs keeps them). If the menu ever disappears, run
//  setupOutreach once more (step 2 above).
//  This file is built from client-interest/src (build_outreach.py).
// ════════════════════════════════════════════════════════════

const OUT_TAB_CONTACTS = 'Contacts';
const OUT_TAB_LOG      = 'Email Log';
const OUT_TAB_DNE      = 'Do Not Email';
const OUT_TAB_TODAY    = 'Today';

const OUT_CONTACT_HDRS = ['Contact ID', 'Added On', 'Full Name', 'Email', 'Phone', 'Company', 'Country', 'City',
  'Group', 'OK to Email (Yes/No)', 'Notes / Interests', 'Client Number', 'Last Emailed', 'Emails Sent', 'Language'];
const OUT_LOG_HDRS = ['Sent At', 'Campaign', 'Email', 'Name', 'From List', 'Reference', 'Result', 'Note'];
const OUT_DNE_HDRS = ['Email', 'Added On', 'Reason'];

// Emails left over each day for the form's own emails (client confirmation
// and new-lead alert), so a big batch never blocks a new enquiry.
const OUT_RESERVED_DAILY = 10;
const OUT_TIME_BUDGET_MS = 270000;          // stop a run after 4.5 minutes (Apps Script allows 6)
const OUT_TEST_MODE_MAX  = 3;               // with "Test Mode Email Override" set, send at most 3
const OUT_UNSUB_SUBJECT  = 'Unsubscribe EFIC emails';
const OUT_NAVY = '#14213D', OUT_GOLD = '#E7B165', OUT_OFFWHITE = '#F7F6F2', OUT_GREY = '#4A5568';


// ── MENU & SET-UP ───────────────────────────────────────────

function setupOutreach() {
  outGuard_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  outEnsureTab_(ss, OUT_TAB_CONTACTS, OUT_CONTACT_HDRS, [110, 140, 170, 220, 140, 160, 110, 110, 140, 130, 260, 170, 140, 90, 110]);
  outEnsureTab_(ss, OUT_TAB_LOG, OUT_LOG_HDRS, [150, 200, 220, 160, 90, 170, 90, 260]);
  outEnsureTab_(ss, OUT_TAB_DNE, OUT_DNE_HDRS, [240, 150, 260]);

  const con = ss.getSheetByName(OUT_TAB_CONTACTS);
  const rows = Math.max(con.getMaxRows() - 1, 1);
  con.getRange(2, 10, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
  con.getRange(2, 5, rows, 1).setNumberFormat('@');   // phone numbers stay as typed (+254 ..., 07...)

  // Same fix for the form's Phone column: new rows keep their + and leading 0.
  const sub = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (sub) sub.getRange(2, 5, Math.max(sub.getMaxRows() - 1, 1), 1).setNumberFormat('@');

  // Menu on every open, as an installable trigger, so Code.gs's onOpen stays as it is.
  const has = ScriptApp.getProjectTriggers().some(function(t) { return t.getHandlerFunction() === 'outreachOnOpen'; });
  if (!has) ScriptApp.newTrigger('outreachOnOpen').forSpreadsheet(ss).onOpen().create();

  try { addOutreachMenu(); } catch (e) { /* run from the editor: the menu shows after a reload */ }
  if (outStoreGet_('job')) outEnsureContinueTrigger_();
  outSyncContacts_();
  outRefreshToday_(true);

  try {
    SpreadsheetApp.getUi().alert(
      'EFIC Outreach is ready\n\n' +
      '• Contacts tab: add potential clients any time (one per row). Set "OK to Email" to Yes once they agree to hear from you.\n' +
      '• Today tab: follow-ups due, new leads waiting, email numbers.\n' +
      '• Menu "EFIC Outreach → Add a Contact": a form for one person at a time.\n' +
      '• Menu "EFIC Outreach → Send Batch Email": news, videos and payment reminders, in any language, with {{column}} tokens.\n' +
      '• Contacts tab, last column "Language": EN, FR, DE, SW, AR ... (leads use their form language).\n\n' +
      'Reload the Sheet if you do not see the EFIC Outreach menu yet.');
  } catch (e) { /* no UI when run from the editor */ }
}

function outreachOnOpen(e) {
  try { addOutreachMenu(); } catch (err) { console.warn('Outreach menu: ' + err.message); }
  try { if (outStoreGet_('job')) outEnsureContinueTrigger_(); } catch (err) { console.warn('Batch trigger: ' + err.message); }
  try { outRefreshToday_(true); } catch (err) { console.warn('Today tab: ' + err.message); }
}

function addOutreachMenu() {
  SpreadsheetApp.getUi()
    .createMenu('EFIC Outreach')
    .addItem('Add a Contact...', 'openAddContact')
    .addItem('Send Batch Email...', 'openBatchEmail')
    .addItem('Batch Email Status', 'outreachJobMenu')
    .addItem('Refresh Today Tab', 'refreshTodayMenu')
    .addSeparator()
    .addItem('Add Email to Do-Not-Email List...', 'addDoNotEmailMenu')
    .addItem('Repair / Set Up Outreach', 'setupOutreach')
    .addToUi();
}

function openBatchEmail() {
  outGuard_();
  setupOutreachTabsQuiet_();
  outSyncContacts_();
  outScanUnsubscribes_();
  const html = HtmlService.createHtmlOutput(OUT_DIALOG_HTML).setWidth(1100).setHeight(760);
  SpreadsheetApp.getUi().showModalDialog(html, 'Send Batch Email');
}

function refreshTodayMenu() {
  outGuard_();
  outSyncContacts_();
  outScanUnsubscribes_();
  outRefreshToday_(false);
}

function addDoNotEmailMenu() {
  outGuard_();
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt('Do Not Email', 'Email address that should get no more batch emails:', ui.ButtonSet.OK_CANCEL);
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const email = outNormEmail_(resp.getResponseText());
  if (!outValidEmail_(email)) { ui.alert('That does not look like an email address. Nothing was changed.'); return; }
  const added = outAddDoNotEmail_(email, 'Added by hand');
  ui.alert(added ? email + ' will get no more batch emails.' : email + ' was already on the Do Not Email list.');
}


// ── TABS ────────────────────────────────────────────────────

function outEnsureTab_(ss, name, hdrs, widths) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, hdrs.length).setValues([hdrs])
      .setBackground(OUT_NAVY).setFontColor(OUT_GOLD).setFontWeight('bold');
    sh.setFrozenRows(1);
    (widths || []).forEach(function(w, i) { sh.setColumnWidth(i + 1, w); });
    return sh;
  }
  // An older tab: add headings that are missing (new columns go at the end), never move data.
  const have = sh.getRange(1, 1, 1, hdrs.length).getValues()[0];
  hdrs.forEach(function(h, i) {
    if (!String(have[i] || '').trim()) {
      sh.getRange(1, i + 1).setValue(h).setBackground(OUT_NAVY).setFontColor(OUT_GOLD).setFontWeight('bold');
    }
  });
  return sh;
}

function setupOutreachTabsQuiet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  outEnsureTab_(ss, OUT_TAB_CONTACTS, OUT_CONTACT_HDRS);
  outEnsureTab_(ss, OUT_TAB_LOG, OUT_LOG_HDRS);
  outEnsureTab_(ss, OUT_TAB_DNE, OUT_DNE_HDRS);
}

function outRows_(name, cols) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) return [];
  const last = sh.getLastRow();
  return last > 1 ? sh.getRange(2, 1, last - 1, cols).getValues() : [];
}


// ── SMALL HELPERS ───────────────────────────────────────────

function outNormEmail_(v) { return String(v || '').trim().toLowerCase(); }
function outValidEmail_(e) { return /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(e); }
function outClean_(v, max) {
  return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}
function outEsc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function outList_(key, fallback) {
  return (getSettingValue(key) || fallback).split(',').map(function(s) { return s.trim(); }).filter(Boolean);
}
function outTz_() { return getSettingValue('Timezone') || 'Europe/Berlin'; }
function outDay_(v, tz) {
  // A date cell, or the form's "yyyy-mm-dd" text, as "yyyy-MM-dd"; '' if there is none.
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  const m = String(v || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
function outDaysBetween_(a, b) {   // "yyyy-MM-dd" strings; b - a in whole days
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) -
                     Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
}
function outOwnerEmail_() {
  try { return outNormEmail_(Session.getEffectiveUser().getEmail()); } catch (e) { return ''; }
}


// ── DO NOT EMAIL ────────────────────────────────────────────

// Everyone who must not get a batch email: the Do Not Email tab, plus anyone
// marked "Unsubscribed = Yes" on your existing Marketing tab.
function outBlockedSet_() {
  const set = {};
  outRows_(OUT_TAB_DNE, 1).forEach(function(r) { const e = outNormEmail_(r[0]); if (e) set[e] = true; });
  outRows_(SHEET_MARKETING, 5).forEach(function(r) {
    if (String(r[4]).trim() === 'Yes') { const e = outNormEmail_(r[2]); if (e) set[e] = true; }
  });
  return set;
}

function outAddDoNotEmail_(email, reason) {
  setupOutreachTabsQuiet_();
  email = outNormEmail_(email);
  if (!email || outBlockedSet_()[email]) return false;
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_DNE).appendRow([email, new Date(), reason || '']);
  return true;
}

// Replies to the Unsubscribe link arrive with a fixed subject; their senders
// go onto Do Not Email. Quietly does nothing if Gmail can't be read.
function outScanUnsubscribes_() {
  let added = 0;
  try {
    const own = outOwnerEmail_();
    const threads = GmailApp.search('subject:"' + OUT_UNSUB_SUBJECT + '" newer_than:365d', 0, 100);
    threads.forEach(function(t) {
      t.getMessages().forEach(function(m) {
        const from = String(m.getFrom() || '');
        const hit = from.match(/<([^>]+)>/);
        const email = outNormEmail_(hit ? hit[1] : from);
        if (email && email !== own && outValidEmail_(email) && outAddDoNotEmail_(email, 'Replied "Unsubscribe"')) added++;
      });
    });
  } catch (e) {
    console.warn('Unsubscribe scan skipped: ' + e.message);
  }
  return added;
}


// ── CONTACTS ────────────────────────────────────────────────

// Fills in a Contact ID and "Added On" for new rows, and the Client Number
// for contacts who have since filled in the form.
function outSyncContacts_() {
  const ss  = SpreadsheetApp.getActiveSpreadsheet();
  const con = ss.getSheetByName(OUT_TAB_CONTACTS);
  if (!con || con.getLastRow() < 2) return;
  const rows = con.getRange(2, 1, con.getLastRow() - 1, 12).getValues();

  const leadByEmail = {};
  outRows_(SHEET_SUBMISSIONS, 4).forEach(function(r) {
    const e = outNormEmail_(r[3]);
    if (e && !leadByEmail[e]) leadByEmail[e] = String(r[0]);
  });

  let maxId = 0;
  rows.forEach(function(r) { const m = String(r[0]).match(/^CON-(\d+)$/); if (m) maxId = Math.max(maxId, +m[1]); });

  // Worked out in memory, then written in one go per column (writing row by
  // row is slow when you paste hundreds of contacts at once).
  const idCols = rows.map(function(r) { return [r[0], r[1]]; });
  const leadCol = rows.map(function(r) { return [r[11]]; });
  let idDirty = false, leadDirty = false;
  rows.forEach(function(r, i) {
    const hasPerson = String(r[2]).trim() || String(r[3]).trim();
    if (!hasPerson) return;
    if (!String(r[0]).trim()) {
      maxId++;
      idCols[i] = ['CON-' + ('000' + maxId).slice(-4), r[1] || new Date()];
      idDirty = true;
    }
    const lead = leadByEmail[outNormEmail_(r[3])];
    if (lead && String(r[11]).trim() !== lead) { leadCol[i] = [lead]; leadDirty = true; }
  });
  if (idDirty) con.getRange(2, 1, idCols.length, 2).setValues(idCols);
  if (leadDirty) con.getRange(2, 12, leadCol.length, 1).setValues(leadCol);
}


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


// ── ADD A CONTACT (a form, instead of typing into the tab) ──

function openAddContact() {
  outGuard_();
  setupOutreachTabsQuiet_();
  const html = HtmlService.createHtmlOutput(OUT_ADD_HTML).setWidth(560).setHeight(720);
  SpreadsheetApp.getUi().showModalDialog(html, 'Add a Contact');
}

function outreachAddData() {
  outGuard_();
  const groups = {}, countries = {};
  outAllRows_(OUT_TAB_CONTACTS).forEach(function(r) {
    const g = String(r[8] || '').trim(); if (g) groups[g] = true;
    const c = String(r[6] || '').trim(); if (c) countries[c] = true;
  });
  outRows_(SHEET_SUBMISSIONS, 7).forEach(function(r) { const c = String(r[6] || '').trim(); if (c) countries[c] = true; });
  return {
    groups: Object.keys(groups).sort(),
    countries: Object.keys(countries).sort(),
    langs: OUT_LANGS.map(function(L) { return { code: L[0], name: L[1] }; })
  };
}

// c: { name, email, phone, company, country, city, group, ok ('Yes'/'No'), notes, lang }
function outreachAddContact(c) {
  outGuard_();
  c = c || {};
  const p = {
    name:    outClean_(c.name, 120),
    email:   outNormEmail_(outClean_(c.email, 200)),
    phone:   outClean_(c.phone, 40),
    company: outClean_(c.company, 120),
    country: outClean_(c.country, 80),
    city:    outClean_(c.city, 80),
    group:   outClean_(c.group, 80),
    ok:      c.ok === 'Yes' ? 'Yes' : (c.ok === 'No' ? 'No' : ''),
    notes:   outClean_(c.notes, 1000),
    lang:    outLangCode_(c.lang) || ''
  };
  if (!p.name) return { ok: false, field: 'name', msg: 'Write the person\'s name first.' };
  if (!p.email && !p.phone) return { ok: false, field: 'email', msg: 'Add an email or a phone number, so you can reach them.' };
  if (p.email && !outValidEmail_(p.email)) return { ok: false, field: 'email', msg: 'This email does not look right: ' + p.email };
  if (!p.ok) return { ok: false, field: 'ok', msg: 'Choose Yes or No: has this person agreed to get your emails?' };
  const shownName = p.name;
  // Spreadsheet safety: text that starts with = + - @ is shown as text, never run as a formula.
  // (A phone number like +254 ... stays as it is: the Phone column is plain text.)
  ['name', 'company', 'country', 'city', 'group', 'notes'].forEach(function(k) {
    if (/^[=+\-@]/.test(p[k])) p[k] = "'" + p[k];
  });
  if (/^[=@]/.test(p.phone)) p.phone = "'" + p.phone;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, msg: 'The Sheet is busy. Try again in a moment.' };
  try {
    setupOutreachTabsQuiet_();
    const con = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_CONTACTS);
    const rows = outAllRows_(OUT_TAB_CONTACTS);
    if (p.email) {
      for (let i = 0; i < rows.length; i++) {
        if (outNormEmail_(rows[i][3]) === p.email) {
          return { ok: false, field: 'email', msg: p.email + ' is already on the Contacts tab: ' + (String(rows[i][2]).trim() || 'no name') +
            (rows[i][0] ? ' (' + rows[i][0] + ', row ' + (i + 2) + ')' : ' (row ' + (i + 2) + ')') + '. Change that row instead.' };
        }
      }
    }
    // Write into the first row after the last person (never over someone).
    let last = 1;
    rows.forEach(function(r, i) { if (r.slice(0, 15).some(function(v) { return String(v).trim() !== ''; })) last = i + 2; });
    const rowNo = last + 1;
    con.getRange(rowNo, 5).setNumberFormat('@');
    con.getRange(rowNo, 1, 1, 15).setValues([['', new Date(), p.name, p.email, p.phone, p.company, p.country, p.city, p.group, p.ok, p.notes, '', '', '', p.lang]]);
    outSyncContacts_();
    const id = String(con.getRange(rowNo, 1).getValue());
    const lead = String(con.getRange(rowNo, 12).getValue());
    let msg = 'Added ' + shownName + ' (' + id + ').';
    if (lead) msg += ' They also filled in your form: ' + lead + '.';
    if (p.email && outBlockedSet_()[p.email]) msg += ' Note: this email is on your Do Not Email list, so they get no batch emails.';
    else if (p.ok === 'No') msg += ' "OK to Email" is No, so they get no batch emails until you change it to Yes.';
    return { ok: true, msg: msg, id: id, row: rowNo };
  } finally {
    lock.releaseLock();
  }
}


// ── TODAY TAB  (what needs you today) ──────────────────────

// From the window and the menu (checked), and from the open trigger (outRefreshToday_ directly).
function refreshToday(silent) {
  outGuard_();
  return outRefreshToday_(silent);
}

function outRefreshToday_(silent) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(OUT_TAB_TODAY);
  if (!sh) sh = ss.insertSheet(OUT_TAB_TODAY, 0);
  sh.clear();

  const tz = outTz_();
  const now = new Date();
  const today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const subs = outRows_(SHEET_SUBMISSIONS, 21);
  const active = subs.filter(function(r) {
    const s = String(r[18] || '').trim() || 'New';
    return s !== STATUS_LOST && s !== STATUS_DONE;
  });
  const comm = function(v) { return (typeof COMM_METHOD_LABELS !== 'undefined' && COMM_METHOD_LABELS[v]) || v || ''; };

  // Follow-ups: overdue first, then today, then the next 7 days.
  const follow = [];
  let overdue = 0, dueToday = 0, next7 = 0, noDate = 0;
  active.forEach(function(r) {
    const day = outDay_(r[12], tz);
    if (!day) { noDate++; return; }
    const diff = outDaysBetween_(today, day);
    if (diff < 0) overdue++; else if (diff === 0) dueToday++; else if (diff <= 7) next7++; else return;
    follow.push([day, diff < 0 ? (-diff) + ' days late' : diff === 0 ? 'Today' : 'In ' + diff + ' days',
      r[0], r[2], r[17], String(r[18] || '') || 'New', comm(r[11]), String(r[4]), r[3]]);
  });
  follow.sort(function(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

  // New leads nobody has picked up yet (Status still "New"), oldest first.
  const waiting = active.filter(function(r) { return (String(r[18] || '').trim() || 'New') === 'New'; })
    .map(function(r) {
      const got = outDay_(r[1], tz);
      return [got, got ? outDaysBetween_(got, today) + ' days' : '', r[0], r[2], r[6], String(r[9]).slice(0, 80), comm(r[11]), String(r[4]), r[3]];
    })
    .sort(function(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

  // Email numbers.
  const contacts = outRows_(OUT_TAB_CONTACTS, 12).filter(function(r) { return String(r[2]).trim() || String(r[3]).trim(); });
  const okContacts = contacts.filter(function(r) { return String(r[9]).trim() === 'Yes'; }).length;
  const turned = contacts.filter(function(r) { return String(r[11]).trim(); }).length;
  const logRows = outRows_(OUT_TAB_LOG, 7);
  const d30 = new Date(now.getTime() - 30 * 86400000);
  const sent30 = logRows.filter(function(r) { return r[6] === 'Sent' && new Date(r[0]) >= d30; }).length;
  const blocked = outRows_(OUT_TAB_DNE, 1).length;
  const camp = {};
  logRows.forEach(function(r) {
    if (r[6] === 'Test') return;
    const k = String(r[1]); camp[k] = camp[k] || { sent: 0, failed: 0, last: null };
    if (r[6] === 'Sent') camp[k].sent++; else camp[k].failed++;
    const t = new Date(r[0]); if (!camp[k].last || t > camp[k].last) camp[k].last = t;
  });
  const campRows = Object.keys(camp).map(function(k) {
    return [k, camp[k].sent, camp[k].failed, Utilities.formatDate(camp[k].last, tz, 'dd MMM yyyy HH:mm')];
  }).sort(function(a, b) { return a[3] < b[3] ? 1 : -1; }).slice(0, 8);

  // ── Layout ──
  const W = 9;
  sh.getRange(1, 1, 1, W).setValue('Today  |  ' + Utilities.formatDate(now, tz, 'EEEE, dd MMMM yyyy'))
    .setFontSize(18).setFontWeight('bold').setFontColor(OUT_NAVY);
  sh.getRange(2, 1, 1, W)
    .setValue('What needs you today. Updates when you open the Sheet, or via EFIC Outreach -> Refresh Today Tab. Last update ' +
      Utilities.formatDate(now, tz, 'HH:mm') + '.')
    .setFontColor(OUT_GREY).setFontSize(10);

  const kpis = [
    ['Overdue follow-ups', overdue], ['Follow-ups today', dueToday], ['Next 7 days', next7],
    ['New leads waiting', waiting.length], ['Active leads, no follow-up date', noDate],
    ['Contacts OK to email', okContacts + ' / ' + contacts.length], ['Contacts now leads', turned],
    ['Emails sent (30 days)', sent30], ['Do Not Email', blocked]
  ];
  sh.getRange(4, 1, 1, W).setValues([kpis.map(function(k) { return k[0]; })])
    .setFontSize(9).setFontWeight('bold').setFontColor(OUT_GREY).setWrap(true);
  sh.getRange(5, 1, 1, W).setValues([kpis.map(function(k) { return k[1]; })])
    .setFontSize(22).setFontWeight('bold').setFontColor(OUT_NAVY).setHorizontalAlignment('left');
  sh.getRange(4, 1, 2, W).setBackground(OUT_OFFWHITE);
  sh.setRowHeight(5, 42);

  let row = 7;
  function section(title, hdrs, data, empty) {
    sh.getRange(row, 1, 1, W).setValue(title).setFontSize(13).setFontWeight('bold').setFontColor(OUT_NAVY);
    row++;
    sh.getRange(row, 1, 1, hdrs.length).setValues([hdrs]).setBackground(OUT_NAVY).setFontColor(OUT_GOLD).setFontWeight('bold');
    row++;
    if (!data.length) {
      sh.getRange(row, 1, 1, W).setValue(empty).setFontColor(OUT_GREY);
      row += 2;
      return row - 2;
    }
    const shown = data.slice(0, 40);
    sh.getRange(row, 1, shown.length, hdrs.length).setNumberFormat('@').setValues(shown);
    const first = row;
    row += shown.length;
    if (data.length > shown.length) {
      sh.getRange(row, 1, 1, W).setValue('+ ' + (data.length - shown.length) + ' more on the Submissions tab').setFontColor(OUT_GREY);
      row++;
    }
    row++;
    return first;
  }

  const fFirst = section('Follow-ups due  (overdue first, then the next 7 days)',
    ['Follow-Up Date', 'When', 'Client Number', 'Name', 'Stage', 'Status', 'Contact By', 'Phone', 'Email'],
    follow, 'Nothing due. Well done.');
  follow.slice(0, 40).forEach(function(f, i) {
    if (/late/.test(f[1])) sh.getRange(fFirst + i, 1, 1, W).setFontWeight('bold').setBackground(OUT_OFFWHITE);
  });
  section('New leads waiting for a first reply  (Status is still "New", oldest first)',
    ['Received', 'Waiting', 'Client Number', 'Name', 'Country', 'Services', 'Contact By', 'Phone', 'Email'],
    waiting, 'No new leads waiting.');
  section('Recent batch emails', ['Campaign', 'Sent', 'Failed', 'Last Sent'], campRows,
    'No batch emails yet. Use EFIC Outreach -> Send Batch Email.');

  [120, 110, 170, 170, 150, 120, 110, 140, 220].forEach(function(w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setFrozenRows(5);
  if (!silent) {
    try { SpreadsheetApp.getUi().alert('Today tab updated.'); } catch (e) { /* no UI */ }
  }
  return { overdue: overdue, dueToday: dueToday, next7: next7, waiting: waiting.length, noDate: noDate, sent30: sent30 };
}


// ── THE BATCH EMAIL WINDOW (HTML, from src/outreach-dialog.html) ──

const OUT_DIALOG_HTML = "<!DOCTYPE html><html><head><base target=\"_top\"><meta charset=\"utf-8\">\n<style>\n*{box-sizing:border-box}\nbody{margin:0;font:14px/1.45 Calibri,Arial,sans-serif;color:#14213D;background:#F7F6F2}\n.wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;padding:14px;height:100vh}\n.col{overflow:auto;min-width:0}\n.card{background:#fff;border:1px solid #E2DFD6;border-top:3px solid #14213D;padding:14px 16px;margin:0 0 12px}\nh2{font:700 15px Montserrat,Arial,sans-serif;margin:0 0 10px}\nh2 span{display:inline-block;width:22px;height:22px;border-radius:50%;background:#14213D;color:#fff;text-align:center;line-height:22px;font-size:12px;margin-right:6px}\nlabel{display:block;font-weight:700;font-size:12.5px;margin:10px 0 4px}\nsmall,.hint{color:#4A5568;font-size:12px;font-weight:400}\ninput[type=text],input[type=datetime-local],textarea,select{width:100%;font:15px Calibri,Arial,sans-serif;padding:8px 10px;border:1px solid #CFCBBF;border-radius:3px;color:#14213D;background:#fff}\ninput:focus,textarea:focus,select:focus{outline:2px solid #E7B165;border-color:#14213D}\ntextarea{height:200px;resize:vertical}\n.chips{display:flex;flex-wrap:wrap;gap:6px}\n.chip{display:flex;align-items:center;gap:5px;border:1px solid #CFCBBF;border-radius:3px;padding:5px 8px;font-size:12.5px;background:#fff;cursor:pointer;font-weight:400;margin:0}\n.chip input{margin:0}\n.box{border-left:3px solid #E7B165;padding:4px 0 4px 10px;margin:8px 0}\n.top{display:flex;align-items:center;gap:8px;font-weight:700;margin:0}\n.types{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}\n.type{border:2px solid #CFCBBF;border-radius:3px;padding:8px;cursor:pointer;background:#fff;margin:0;font-weight:700}\n.type small{display:block;font-weight:400}\n.type.on{border-color:#14213D;background:#F7F6F2}\n.type input{position:absolute;opacity:0}\n.langs{display:flex;flex-wrap:wrap;gap:4px;align-items:center;border-bottom:2px solid #14213D;padding:0 0 6px;margin:4px 0 6px}\n.lang{font:700 12px Montserrat,Arial,sans-serif;padding:6px 9px;border:1px solid #CFCBBF;background:#fff;color:#14213D;border-radius:3px 3px 0 0;cursor:pointer}\n.lang.on{background:#14213D;color:#fff;border-color:#14213D}\n.lang .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#E7B165;margin-left:5px;vertical-align:middle}\n.lang.main:after{content:\" (main)\";font-weight:400}\n.addlang{width:auto;font-size:12px;padding:5px}\n.row2{display:grid;grid-template-columns:1fr 2fr;gap:6px}\n.tok{font-family:Consolas,monospace;font-size:12px;background:#F7F6F2;border:1px solid #E2DFD6;border-radius:3px;padding:2px 6px;cursor:pointer;color:#14213D}\n.tok:hover,.tok:focus-visible{border-color:#14213D}\n.toks{display:flex;flex-wrap:wrap;gap:4px;max-height:96px;overflow:auto}\n.tokgroup{font-size:11px;color:#4A5568;font-weight:700;width:100%;margin-top:4px}\n.count{background:#14213D;color:#fff;padding:12px 14px;margin:0 0 10px;font-size:13px}\n.count b{color:#E7B165;font-size:22px;font-family:Montserrat,Arial,sans-serif}\n.job{background:#fff;border:1px solid #C9924A;border-left:4px solid #C9924A;padding:10px 12px;margin:0 0 10px;display:none}\n.job.show{display:block}\n.btns{display:flex;gap:8px;flex-wrap:wrap}\nbutton{font:700 14px Montserrat,Arial,sans-serif;padding:11px 16px;border-radius:3px;cursor:pointer;border:2px solid #14213D}\n.gold{background:#E7B165;color:#14213D;border-color:#E7B165}\n.line{background:#fff;color:#14213D}\n.small{padding:6px 10px;font-size:12px}\nbutton:disabled{opacity:.5;cursor:default}\nbutton:focus-visible,.lang:focus-visible{outline:3px solid #14213D;outline-offset:2px}\n.msg{margin:10px 0 0;padding:10px 12px;border:1px solid #C9924A;background:#fff;display:none}\n.msg.show{display:block}\n.msg.bad:before{content:\"!\";display:inline-block;width:18px;height:18px;border-radius:50%;background:#14213D;color:#fff;text-align:center;font-weight:700;margin-right:6px;line-height:18px}\n.pv{background:#fff;border:1px solid #E2DFD6}\n.pvhead{padding:8px 12px;border-bottom:1px solid #E2DFD6;font-size:12.5px;color:#4A5568}\n.pvhead b{color:#14213D}\niframe{width:100%;height:440px;border:0;display:block}\n.only{display:none}\nbody[data-type=video] .only.video,body[data-type=news] .only.news,body[data-type=payment] .only.payment{display:block}\nbody[data-type=payment] .nopay{display:none}\n</style></head><body data-type=\"news\"><div class=\"wrap\"><div class=\"col\">\n\n<div class=\"card\"><h2><span>1</span>What kind of email</h2>\n<div class=\"types\" role=\"radiogroup\" aria-label=\"Kind of email\">\n<label class=\"type on\"><input type=\"radio\" name=\"type\" value=\"news\" checked>News / information<small>Updates, offers, tips</small></label>\n<label class=\"type\"><input type=\"radio\" name=\"type\" value=\"video\">Video<small>Link with a picture and a Watch button</small></label>\n<label class=\"type\"><input type=\"radio\" name=\"type\" value=\"payment\">Payment reminder<small>Clients with an unpaid invoice</small></label>\n</div></div>\n\n<div class=\"card\"><h2><span>2</span>Who gets it</h2>\n<div class=\"box\"><label class=\"top\"><input type=\"checkbox\" id=\"useLeads\" checked> Leads from your website form</label>\n<label>Stage</label><div class=\"chips\" id=\"stages\"></div><label>Status</label><div class=\"chips\" id=\"statuses\"></div>\n<div class=\"hint nopay\">Only leads who ticked the GDPR consent box.</div>\n<div class=\"hint only payment\">Only leads with an \"Active\" invoice in your Invoice Log. Set an invoice to \"Paid\" there and it gets no more reminders.</div></div>\n<div class=\"box nopay\"><label class=\"top\"><input type=\"checkbox\" id=\"useContacts\" checked> Contacts tab (potential clients)</label>\n<label>Group</label><div class=\"chips\" id=\"groups\"></div><div class=\"hint\">Only contacts with \"OK to Email\" = Yes.</div></div></div>\n\n<div class=\"card\"><h2><span>3</span>Your email</h2>\n<label for=\"campaign\">Campaign name <small>(same name = carry on where it stopped; new name = new email for everyone)</small></label>\n<input type=\"text\" id=\"campaign\" maxlength=\"80\">\n<label>Language <small>Each person gets their own language. No version in their language? They get your main one.</small></label>\n<div class=\"langs\" id=\"langs\"></div>\n<div class=\"btns\" style=\"margin:0 0 4px\"><button class=\"line small\" id=\"translate\" type=\"button\">Translate from main language</button>\n<button class=\"line small\" id=\"makeMain\" type=\"button\">Make this my main language</button>\n<button class=\"line small\" id=\"dropLang\" type=\"button\">Remove this version</button></div>\n<label for=\"headline\">Headline <small>(optional, big text at the top)</small></label><input type=\"text\" id=\"headline\" maxlength=\"120\">\n<label for=\"subject\">Subject</label><input type=\"text\" id=\"subject\" maxlength=\"150\">\n<label for=\"body\">Message <small>Blank line = new paragraph. \"- \" at the start of a line = bullet.</small></label>\n<textarea id=\"body\" maxlength=\"10000\"></textarea>\n<label>Tokens <small>Click to put one into the message. Any column of the person's row works: write its heading in double curly brackets.</small></label>\n<div class=\"toks\" id=\"toks\"></div>\n<div class=\"only video\"><label for=\"videoUrl\">Video link <small>YouTube shows its picture by itself</small></label><input type=\"text\" id=\"videoUrl\" maxlength=\"500\" placeholder=\"https://www.youtube.com/watch?v=...\"></div>\n<div class=\"only news\"><label for=\"imageUrl\">Picture link <small>(optional, a photo or banner at the top)</small></label><input type=\"text\" id=\"imageUrl\" maxlength=\"500\" placeholder=\"https://...\"></div>\n<label for=\"btnText\">Button <small>(optional)</small></label>\n<div class=\"row2\"><input type=\"text\" id=\"btnText\" maxlength=\"40\" placeholder=\"Button text\"><input type=\"text\" id=\"btnUrl\" maxlength=\"500\" placeholder=\"https://... (not needed for a video)\"></div>\n<label>When</label>\n<div class=\"chips\"><label class=\"chip\"><input type=\"radio\" name=\"when\" value=\"now\" checked> Now</label>\n<label class=\"chip\"><input type=\"radio\" name=\"when\" value=\"later\"> Later:</label>\n<input type=\"datetime-local\" id=\"startAt\" style=\"width:auto\"></div>\n</div></div>\n\n<div class=\"col\">\n<div class=\"count\" id=\"count\">Counting...</div>\n<div class=\"job\" id=\"job\"><b>Running batch:</b> <span id=\"jobText\"></span><div style=\"margin-top:8px\"><button class=\"line small\" id=\"stop\" type=\"button\">Stop the running batch</button></div></div>\n<div class=\"pv\"><div class=\"pvhead\">Preview (<b id=\"pvLang\"></b>) for <b id=\"pvName\">...</b> &nbsp;|&nbsp; Subject: <b id=\"pvSubject\"></b></div><iframe id=\"pv\" title=\"Email preview\"></iframe></div>\n<div class=\"card\" style=\"margin-top:12px\"><div class=\"btns\"><button class=\"line\" id=\"test\" type=\"button\">Send a test to me</button>\n<button class=\"gold\" id=\"send\" type=\"button\">Send</button><button class=\"line\" id=\"close\" type=\"button\">Close</button></div>\n<div class=\"msg\" id=\"msg\" role=\"status\" aria-live=\"polite\"></div></div>\n</div></div>\n<script>\n(function () {\n  var D = null, lastCount = null, armed = false, tCount = null, tPrev = null;\n  var V = {}, cur = 'EN', main = 'EN', type = 'news', shown = [];\n  var NAMES = {};\n  var TEMPLATES = {\n    news: { subject: '', body: 'Hi {{FirstName}},\\n\\n', btnText: '' },\n    video: { subject: 'New video: ', body: 'Hi {{FirstName}},\\n\\nWe made a short video for you about ...\\n\\n', btnText: 'Watch the video' },\n    payment: { subject: 'Payment reminder: invoice {{Invoice Number}}',\n      body: 'Dear {{FirstName}},\\n\\nThis is a friendly reminder that invoice {{Invoice Number}} from {{Date Issued}} for {{Currency}} {{Amount}} is still open.\\n\\n{{Invoice Box}}\\n\\nIf you have already paid, thank you, and please ignore this email. If you have a question, just reply to this email.\\n\\nKind regards,\\n{{OrgName}}', btnText: '' }\n  };\n  function $(id) { return document.getElementById(id); }\n  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;'); }\n  function pl(k, one, many) { return k + ' ' + (k === 1 ? one : many); }\n  function call(fn, arg1, arg2, ok) {\n    google.script.run.withSuccessHandler(ok).withFailureHandler(fail)[fn](arg1, arg2);\n  }\n  function chips(el, items, checked) {\n    el.innerHTML = items.map(function (it) {\n      var n = typeof it === 'string' ? it : it.name, c = typeof it === 'string' ? '' : ' (' + it.count + ')';\n      return '<label class=\"chip\"><input type=\"checkbox\" value=\"' + esc(n) + '\"' + (checked(n) ? ' checked' : '') + '> ' + esc(n) + c + '</label>';\n    }).join('') || '<span class=\"hint\">None yet. Add people on the Contacts tab.</span>';\n  }\n  function ticked(el) { return Array.prototype.slice.call(el.querySelectorAll('input:checked')).map(function (i) { return i.value; }); }\n  function save() { V[cur] = { subject: $('subject').value, body: $('body').value, btnText: $('btnText').value, headline: $('headline').value }; }\n  function load() { var v = V[cur] || {}; $('subject').value = v.subject || ''; $('body').value = v.body || ''; $('btnText').value = v.btnText || ''; $('headline').value = v.headline || ''; }\n  function filled(l) { return V[l] && V[l].subject && V[l].body; }\n  function draft() {\n    save();\n    var later = document.querySelector('input[name=when]:checked').value === 'later';\n    return { type: type, campaign: $('campaign').value, main: main, versions: V, btnUrl: $('btnUrl').value, videoUrl: $('videoUrl').value,\n      imageUrl: $('imageUrl').value, startAt: later ? $('startAt').value : '', leads: $('useLeads').checked, contacts: $('useContacts').checked,\n      stages: ticked($('stages')), statuses: ticked($('statuses')), groups: ticked($('groups')) };\n  }\n  function say(t, bad) { var m = $('msg'); m.textContent = t; m.className = 'msg show' + (bad ? ' bad' : ''); }\n  function busy(b) { $('send').disabled = b; $('test').disabled = b; }\n  function disarm() { armed = false; $('send').textContent = lastCount && lastCount.ready ? 'Send to ' + lastCount.ready + ' people' : 'Send'; }\n  function fail(e) { busy(false); say('Something went wrong: ' + (e && e.message ? e.message : e), true); }\n\n  function drawLangs() {\n    var opts = D.langs.filter(function (L) { return shown.indexOf(L.code) === -1; });\n    $('langs').innerHTML = shown.map(function (c) {\n      return '<button type=\"button\" class=\"lang' + (c === cur ? ' on' : '') + (c === main ? ' main' : '') + '\" data-lang=\"' + c + '\" aria-pressed=\"' + (c === cur) + '\" title=\"' + esc(NAMES[c] || c) + '\">' +\n        c + (filled(c) ? '<span class=\"dot\" aria-label=\"written\"></span>' : '') + '</button>';\n    }).join('') + '<select class=\"addlang\" id=\"addLang\" aria-label=\"Add a language\"><option value=\"\">+ language</option>' +\n      opts.map(function (L) { return '<option value=\"' + L.code + '\">' + esc(L.name) + ' (' + L.code + ')</option>'; }).join('') + '</select>';\n    $('translate').style.display = cur === main ? 'none' : '';\n    $('makeMain').style.display = cur === main ? 'none' : '';\n    $('dropLang').style.display = cur === main ? 'none' : '';\n    $('translate').textContent = 'Translate from ' + (NAMES[main] || main);\n  }\n  function drawTokens() {\n    var t = D.tokens, groups = [['Name', t.names], ['Your brand', t.brand]];\n    if (t.charts && t.charts.length) groups.push(['Dashboard charts (as a picture)', t.charts]);\n    if (type === 'payment') groups.push(['Invoice', t.invoice]);\n    groups.push(['Lead columns (Submissions)', t.lead]);\n    if (type !== 'payment') groups.push(['Contact columns', t.contact.filter(function (n) { return t.lead.indexOf(n) === -1; })]);\n    $('toks').innerHTML = groups.map(function (g) {\n      return '<span class=\"tokgroup\">' + esc(g[0]) + '</span>' + g[1].map(function (n) {\n        return '<button type=\"button\" class=\"tok\" data-tok=\"{{' + esc(n) + '}}\">{{' + esc(n) + '}}</button>';\n      }).join('');\n    }).join('');\n  }\n  function count() {\n    clearTimeout(tCount);\n    tCount = setTimeout(function () { call('outreachCount', draft(), undefined, showCount); }, 350);\n  }\n  function showCount(c) {\n    lastCount = c;\n    var s = c.skipped, bits = [];\n    if (s.noConsent) bits.push(pl(s.noConsent, 'lead', 'leads') + ' without consent');\n    if (s.notOk) bits.push(pl(s.notOk, 'contact', 'contacts') + ' not marked OK to Email');\n    if (s.unsubscribed) bits.push(s.unsubscribed + ' unsubscribed');\n    if (s.badEmail) bits.push(s.badEmail + ' with no valid email');\n    if (s.duplicate) bits.push(pl(s.duplicate, 'double', 'doubles'));\n    if (s.noInvoice && type === 'payment') bits.push(pl(s.noInvoice, 'lead', 'leads') + ' with no open invoice');\n    var langs = Object.keys(c.byLang).map(function (l) { return l + ' ' + c.byLang[l]; }).join(', ');\n    var fb = Object.keys(c.fallback).map(function (l) { return c.fallback[l] + ' ' + (NAMES[l] || l); });\n    var h = '<b>' + c.ready + '</b> people will get this email (' + pl(c.leads, 'lead', 'leads') + ', ' + pl(c.contacts, 'contact', 'contacts') + ')';\n    if (langs) h += '<br>In: ' + esc(langs) + '.';\n    if (fb.length) h += '<br>No version yet in their language: ' + esc(fb.join(', ')) + ' (they get ' + esc(NAMES[main] || main) + ').';\n    if (c.alreadySent) h += '<br>' + c.alreadySent + ' already got this campaign and are skipped.';\n    if (bits.length) h += '<br>Left out: ' + esc(bits.join(', ')) + '.';\n    if (c.unknownTokens.length) h += '<br>Unknown token(s), they stay empty: ' + esc(c.unknownTokens.map(function (t) { return '{{' + t + '}}'; }).join(' ')) + '.';\n    h += '<br>You can send about ' + c.quota + ' today' + (c.ready > c.quota ? '; the rest goes out by itself when Gmail allows more.' : '.');\n    if (D.testMode) h += '<br>TEST MODE is on: emails go to ' + esc(D.testMode) + '.';\n    $('count').innerHTML = h;\n    showJob(c.job);\n    disarm();\n  }\n  function showJob(j) {\n    $('job').className = 'job' + (j ? ' show' : '');\n    $('jobText').textContent = j ? '\"' + j.campaign + '\": ' + j.text : '';\n  }\n  function preview() {\n    clearTimeout(tPrev);\n    tPrev = setTimeout(function () {\n      call('outreachPreview', draft(), cur, function (p) {\n        $('pv').srcdoc = p.html || '<p style=\"font:14px Arial;color:#4A5568;padding:20px\">Write a subject and a message to see the preview.</p>';\n        $('pvSubject').textContent = p.subject; $('pvName').textContent = p.sampleName; $('pvLang').textContent = NAMES[p.lang] || p.lang;\n      });\n    }, 600);\n  }\n  function changed() { disarm(); count(); preview(); }\n  function setType(t, fillIn) {\n    type = t; document.body.setAttribute('data-type', t);\n    Array.prototype.forEach.call(document.querySelectorAll('.type'), function (el) { el.className = 'type' + (el.querySelector('input').value === t ? ' on' : ''); });\n    document.querySelector('input[name=type][value=' + t + ']').checked = true;\n    if (fillIn) {\n      var v = V[main] || {}, isTemplate = !v.body || Object.keys(TEMPLATES).some(function (k) { return v.body === TEMPLATES[k].body; });\n      if (isTemplate) { V[main] = { subject: TEMPLATES[t].subject, body: TEMPLATES[t].body, btnText: TEMPLATES[t].btnText, headline: v.headline || '' }; if (cur === main) load(); }\n    }\n    drawTokens(); drawLangs();\n  }\n  function init(d) {\n    D = d;\n    D.langs.forEach(function (L) { NAMES[L.code] = L.name; });\n    var dr = d.draft || {};\n    chips($('stages'), d.stages, function (n) { return dr.stages ? dr.stages.indexOf(n) > -1 : true; });\n    chips($('statuses'), d.statuses, function (n) { return dr.statuses ? dr.statuses.indexOf(n) > -1 : n !== 'Lost'; });\n    chips($('groups'), d.groups, function (n) { return dr.groups ? dr.groups.indexOf(n) > -1 : true; });\n    if (dr.leads === false) $('useLeads').checked = false;\n    if (dr.contacts === false) $('useContacts').checked = false;\n    V = dr.versions || {};\n    main = dr.main || 'EN'; cur = main;\n    shown = ['EN', 'FR', 'DE', 'SW', 'AR'];\n    d.langsInUse.concat(Object.keys(V)).concat([main]).forEach(function (l) { if (shown.indexOf(l) === -1) shown.push(l); });\n    if (!V[main]) V[main] = { subject: '', body: TEMPLATES.news.body, btnText: '', headline: '' };\n    $('campaign').value = dr.campaign || d.suggested;\n    $('btnUrl').value = dr.btnUrl || ''; $('videoUrl').value = dr.videoUrl || ''; $('imageUrl').value = dr.imageUrl || '';\n    if (dr.startAt) { document.querySelector('input[name=when][value=later]').checked = true; $('startAt').value = dr.startAt; }\n    setType(dr.type || 'news', false);\n    load(); drawLangs(); showJob(d.job);\n    changed();\n  }\n\n  document.addEventListener('input', function (e) {\n    if (!e.target.closest('.card')) return;\n    if (e.target.id === 'startAt') document.querySelector('input[name=when][value=later]').checked = true;\n    disarm();\n    if (e.target.type === 'checkbox' || e.target.id === 'campaign' || /subject|body|headline|btnText/.test(e.target.id)) count();\n    preview();\n    if (/subject|body/.test(e.target.id)) { save(); drawLangs(); }\n  });\n  document.addEventListener('change', function (e) {\n    if (e.target.name === 'type') { setType(e.target.value, true); changed(); return; }\n    if (e.target.id === 'addLang' && e.target.value) {\n      save(); var l = e.target.value; if (shown.indexOf(l) === -1) shown.push(l); cur = l; load(); drawLangs(); preview(); return;\n    }\n    if (e.target.type === 'checkbox' || e.target.type === 'radio') changed();\n  });\n  document.addEventListener('click', function (e) {\n    var b = e.target.closest('.lang');\n    if (b) { save(); cur = b.getAttribute('data-lang'); load(); drawLangs(); preview(); return; }\n    var t = e.target.closest('.tok');\n    if (t) {\n      var ta = $('body'), tok = t.getAttribute('data-tok'), a = ta.selectionStart || ta.value.length, z = ta.selectionEnd || a;\n      ta.value = ta.value.slice(0, a) + tok + ta.value.slice(z); ta.focus(); ta.selectionStart = ta.selectionEnd = a + tok.length;\n      save(); changed();\n    }\n  });\n  $('translate').addEventListener('click', function () {\n    save(); var target = cur; say('Translating to ' + (NAMES[target] || target) + '...');\n    google.script.run.withSuccessHandler(function (r) {\n      if (!r.ok) { say(r.msg, true); return; }\n      V[target] = { subject: r.subject, body: r.body, btnText: r.btnText, headline: r.headline };\n      if (cur === target) load();\n      drawLangs(); changed(); say('Translated by Google. Please read it once before you send.');\n    }).withFailureHandler(fail).outreachTranslate(draft(), main, target);\n  });\n  $('makeMain').addEventListener('click', function () { save(); if (!filled(cur)) { say('Write a subject and a message in this language first.', true); return; } main = cur; drawLangs(); changed(); });\n  $('dropLang').addEventListener('click', function () { delete V[cur]; cur = main; load(); drawLangs(); changed(); });\n  $('test').addEventListener('click', function () {\n    busy(true); say('Sending a test...');\n    google.script.run.withSuccessHandler(function (r) { busy(false); say(r.msg, !r.ok); }).withFailureHandler(fail).outreachSendTest(draft(), cur);\n  });\n  $('send').addEventListener('click', function () {\n    if (!lastCount || !lastCount.ready) { say('Nobody to send to yet. Tick who gets it in step 2.', true); return; }\n    var later = document.querySelector('input[name=when]:checked').value === 'later';\n    if (!armed) {\n      armed = true;\n      $('send').textContent = later ? 'Yes, schedule it' : 'Yes, send to ' + lastCount.ready + ' now';\n      say('Check the preview' + (Object.keys(V).length > 1 ? ' in each language' : '') + '. Click the gold button again to ' + (later ? 'schedule' : 'send') + '.');\n      return;\n    }\n    busy(true); say(later ? 'Scheduling...' : 'Sending... please keep this window open.');\n    google.script.run.withSuccessHandler(function (r) { busy(false); say(r.msg, !r.ok); count(); }).withFailureHandler(fail).outreachSend(draft());\n  });\n  $('stop').addEventListener('click', function () {\n    google.script.run.withSuccessHandler(function (r) { say(r.msg); showJob(null); count(); }).withFailureHandler(fail).outreachStop();\n  });\n  $('close').addEventListener('click', function () { google.script.host.close(); });\n  google.script.run.withSuccessHandler(init).withFailureHandler(fail).outreachDialogData();\n})();\n</script></body></html>\n";

// ── THE ADD A CONTACT WINDOW (HTML, from src/outreach-add.html) ──

const OUT_ADD_HTML = "<!DOCTYPE html><html><head><base target=\"_top\"><meta charset=\"utf-8\">\n<style>\n*{box-sizing:border-box}\nbody{margin:0;font:15px/1.45 Calibri,Arial,sans-serif;color:#14213D;background:#F7F6F2}\nform{padding:16px 18px 18px}\n.card{background:#fff;border:1px solid #E2DFD6;border-top:3px solid #14213D;padding:14px 16px;margin:0 0 12px}\nh2{font:700 15px Montserrat,Arial,sans-serif;margin:0 0 4px}\nlabel{display:block;font-weight:700;font-size:13px;margin:10px 0 4px}\nlabel small,.hint{color:#4A5568;font-size:12px;font-weight:400}\ninput[type=text],input[type=email],input[type=tel],select,textarea{width:100%;font:15px Calibri,Arial,sans-serif;padding:8px 10px;border:1px solid #CFCBBF;border-radius:3px;color:#14213D;background:#fff}\ninput:focus,select:focus,textarea:focus{outline:2px solid #E7B165;border-color:#14213D}\n#name{font-size:19px;padding:10px 12px}\ntextarea{height:64px;resize:vertical}\n.two{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}\n.yn{display:flex;gap:8px}\n.yn label{flex:1;margin:0;border:2px solid #CFCBBF;border-radius:3px;padding:9px 10px;cursor:pointer;background:#fff;font-size:14px}\n.yn label small{display:block}\n.yn input{margin:0 6px 0 0}\n.yn label.on{border-color:#14213D;background:#F7F6F2}\n.bad input,.bad select,.yn.bad label{border-color:#C9924A;background:#FFFDF8}\n.btns{display:flex;gap:8px}\nbutton{font:700 15px Montserrat,Arial,sans-serif;padding:12px 18px;border-radius:3px;cursor:pointer;border:2px solid #14213D}\n.gold{background:#E7B165;color:#14213D;border-color:#E7B165;flex:1}\n.line{background:#fff;color:#14213D}\nbutton:disabled{opacity:.5;cursor:default}\nbutton:focus-visible{outline:3px solid #14213D;outline-offset:2px}\n.msg{margin:10px 0 0;padding:10px 12px;border:1px solid #C9924A;background:#fff;display:none}\n.msg.show{display:block}\n.msg.good{border-color:#14213D;border-left:4px solid #E7B165}\n.msg.bad:before{content:\"!\";display:inline-block;width:18px;height:18px;border-radius:50%;background:#14213D;color:#fff;text-align:center;font-weight:700;margin-right:6px;line-height:18px}\n.count{font-size:12.5px;color:#4A5568;margin:6px 0 0}\n</style></head><body>\n<form id=\"f\" novalidate autocomplete=\"off\">\n<div class=\"card\">\n<h2>Who are you adding?</h2>\n<label for=\"name\">Full name</label>\n<input type=\"text\" id=\"name\" maxlength=\"120\" placeholder=\"e.g. Peter Mwangi\" required>\n<div class=\"two\">\n<div><label for=\"email\">Email</label><input type=\"email\" id=\"email\" maxlength=\"200\" placeholder=\"name@example.com\" inputmode=\"email\"></div>\n<div><label for=\"phone\">Phone / WhatsApp</label><input type=\"tel\" id=\"phone\" maxlength=\"40\" placeholder=\"+254 700 000000\"></div>\n</div>\n<div class=\"hint\">Email or phone: at least one.</div>\n</div>\n\n<div class=\"card\">\n<h2>Where they work and live <small class=\"hint\">(optional)</small></h2>\n<label for=\"company\">Company</label><input type=\"text\" id=\"company\" maxlength=\"120\">\n<div class=\"two\">\n<div><label for=\"country\">Country</label><input type=\"text\" id=\"country\" maxlength=\"80\" list=\"countries\"></div>\n<div><label for=\"city\">City</label><input type=\"text\" id=\"city\" maxlength=\"80\"></div>\n</div>\n<datalist id=\"countries\"></datalist>\n</div>\n\n<div class=\"card\">\n<h2>For your emails</h2>\n<div class=\"two\">\n<div><label for=\"group\">Group <small>pick one or type a new one</small></label><input type=\"text\" id=\"group\" maxlength=\"80\" list=\"groups\" placeholder=\"e.g. School friends\"></div>\n<div><label for=\"lang\">Language</label><select id=\"lang\"></select></div>\n</div>\n<datalist id=\"groups\"></datalist>\n<label id=\"okLabel\">Has this person agreed to get your emails?</label>\n<div class=\"yn\" role=\"radiogroup\" aria-labelledby=\"okLabel\" id=\"okBox\">\n<label><input type=\"radio\" name=\"ok\" value=\"Yes\">Yes<small>They said yes (WhatsApp, a call, a reply)</small></label>\n<label><input type=\"radio\" name=\"ok\" value=\"No\">Not yet<small>Saved, but no batch emails</small></label>\n</div>\n<label for=\"notes\">Notes / interests <small>(optional; you can use it as {{Notes / Interests}})</small></label>\n<textarea id=\"notes\" maxlength=\"1000\" placeholder=\"e.g. Coffee processing, wants machines from Europe\"></textarea>\n</div>\n\n<div class=\"btns\"><button class=\"gold\" id=\"save\" type=\"submit\">Save contact</button><button class=\"line\" id=\"close\" type=\"button\">Close</button></div>\n<div class=\"msg\" id=\"msg\" role=\"status\" aria-live=\"polite\"></div>\n<div class=\"count\" id=\"count\"></div>\n</form>\n<script>\n(function () {\n  var added = 0;\n  function $(id) { return document.getElementById(id); }\n  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\"/g, '&quot;'); }\n  function say(t, kind) { var m = $('msg'); m.textContent = t; m.className = 'msg show ' + (kind || ''); }\n  function mark(field) {\n    Array.prototype.forEach.call(document.querySelectorAll('.bad'), function (el) { el.classList.remove('bad'); });\n    if (!field) return;\n    var el = field === 'ok' ? $('okBox') : $(field);\n    if (!el) return;\n    (field === 'ok' ? el : el.parentNode).classList.add('bad');\n    var focus = field === 'ok' ? el.querySelector('input') : el;\n    focus.focus();\n  }\n  function ok() { var r = document.querySelector('input[name=ok]:checked'); return r ? r.value : ''; }\n  function drawYN() {\n    Array.prototype.forEach.call(document.querySelectorAll('.yn label'), function (l) { l.className = l.querySelector('input').checked ? 'on' : ''; });\n  }\n  function fill(d) {\n    $('groups').innerHTML = d.groups.map(function (g) { return '<option value=\"' + esc(g) + '\">'; }).join('');\n    $('countries').innerHTML = d.countries.map(function (g) { return '<option value=\"' + esc(g) + '\">'; }).join('');\n    $('lang').innerHTML = d.langs.map(function (L) { return '<option value=\"' + L.code + '\"' + (L.code === 'EN' ? ' selected' : '') + '>' + esc(L.name) + ' (' + L.code + ')</option>'; }).join('');\n  }\n  document.addEventListener('change', function (e) { if (e.target.name === 'ok') { drawYN(); mark(''); } });\n  $('f').addEventListener('submit', function (e) {\n    e.preventDefault();\n    var c = { name: $('name').value, email: $('email').value, phone: $('phone').value, company: $('company').value, country: $('country').value,\n      city: $('city').value, group: $('group').value, ok: ok(), notes: $('notes').value, lang: $('lang').value };\n    $('save').disabled = true; say('Saving...');\n    google.script.run.withSuccessHandler(function (r) {\n      $('save').disabled = false;\n      if (!r.ok) { say(r.msg, 'bad'); mark(r.field); return; }\n      mark(''); say(r.msg + ' Add the next one, or click Close.', 'good');\n      added++; $('count').textContent = added + ' added in this window.';\n      // Keep group, country, language and Yes/No for the next person of the same list.\n      ['name', 'email', 'phone', 'company', 'city', 'notes'].forEach(function (k) { $(k).value = ''; });\n      google.script.run.withSuccessHandler(fill).outreachAddData();\n      $('name').focus();\n    }).withFailureHandler(function (err) {\n      $('save').disabled = false; say('Something went wrong: ' + (err && err.message ? err.message : err), 'bad');\n    }).outreachAddContact(c);\n  });\n  $('close').addEventListener('click', function () { google.script.host.close(); });\n  google.script.run.withSuccessHandler(function (d) { fill(d); $('name').focus(); }).withFailureHandler(function (err) { say(String(err && err.message || err), 'bad'); }).outreachAddData();\n})();\n</script></body></html>\n";
