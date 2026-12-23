/**
 * Runs every menu flow of Code.gs against the mock in mock.js.
 *   node region-trade-scorecard/test/run.js [path/to/old-africa/Code.gs]
 * The optional old Africa v3.x Code.gs enables the "update from an older version" and
 * "Africa gives the same scores as before" tests.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createEnv, calls, colLetter } = require('./mock');

const CODE = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
const OLD = process.argv[2] && fs.existsSync(process.argv[2]) ? fs.readFileSync(process.argv[2], 'utf8') : null;

let failures = 0, passes = 0;
const log = [];
function check(cond, msg) {
  if (cond) { passes++; } else { failures++; log.push('FAIL: ' + msg); console.log('FAIL: ' + msg); }
}
function section(t) { console.log('\n== ' + t); }

/** Loads a Code.gs into a fresh context bound to env; exposes consts through __T. */
function load(env, code, isNew) {
  const ctx = vm.createContext(Object.assign({}, env.globals));
  const expose = isNew
    ? '\nthis.__T = { REGIONS, APP, L, CRITERIA, VA_CRITERIA, HS2, TAB_HELP, NEED_LABELS, DEFAULT_INDICATORS, BASE_ABBREVIATIONS, ECO_INDICATORS, AI_INDICATORS, AI_HEAD, histYears_ };'
    : '\nthis.__T = { APP, L, CRITERIA };';
  vm.runInContext(code + expose, ctx, { filename: isNew ? 'Code.gs' : 'old-Code.gs' });
  return ctx;
}

function values(env, name, firstRow, cols) {
  const sh = env.sheet(name);
  const last = sh.getLastRow();
  if (last < firstRow) return [];
  return sh.getRange(firstRow, 1, last - firstRow + 1, cols).getValues().filter(r => r[0] !== '');
}

// ------------------------------------------------------------------
// Fake network responses
// ------------------------------------------------------------------
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); }

// A small test world: the countries of every region block plus a few from other World Bank regions.
let WORLD = [];
function setWorld(T) {
  const seen = {};
  WORLD = [];
  Object.keys(T.REGIONS).forEach(k => T.REGIONS[k].countries.forEach(c => {
    if (seen[c[0]]) return;
    seen[c[0]] = true;
    WORLD.push([c[0], c[3], k === 'EUROPE' ? 'Europe & Central Asia' : 'Sub-Saharan Africa']);
  }));
  WORLD.push(['BRA', 'Brazil', 'Latin America & Caribbean'], ['IND', 'India', 'South Asia'], ['JPN', 'Japan', 'East Asia & Pacific'],
    ['USA', 'United States', 'North America'], ['JOR', 'Jordan', 'Middle East & North Africa'], ['KAZ', 'Kazakhstan', 'Europe & Central Asia']);
}

function fakeNetwork(env, mode) {
  env.state.fetchHandler = (url, o) => {
    if (url.indexOf('comtradeapi.un.org') >= 0) {
      if (mode === 'badkey') return { code: 401, body: 'denied' };
      if (!o.headers || !o.headers['Ocp-Apim-Subscription-Key']) return { code: 401, body: 'no key' };
      const q = {};
      url.split('?')[1].split('&').forEach(kv => { const [k, v] = kv.split('='); q[k] = decodeURIComponent(v); });
      const periods = String(q.period).split(',');
      const partners = String(q.partnerCode).split(',');
      const cmds = q.cmdCode === 'AG2' ? Array.from({ length: 97 }, (_, i) => String(i + 1).padStart(2, '0')).filter(x => x !== '77') : q.cmdCode.split(',');
      const data = [];
      periods.forEach(per => ['X', 'M'].forEach(flow => cmds.forEach(cmd => partners.forEach(pc => {
        const h = hash([q.reporterCode, per, flow, cmd, pc].join('|'));
        if (pc !== '0' && h % 9 !== 0) return; // sparse bilateral
        if (h % 5 === 0) return;
        data.push({ period: Number(per), flowCode: flow, cmdCode: cmd, partnerCode: Number(pc), partner2Code: 0,
          motCode: 0, customsCode: 'C00', primaryValue: (h % 100000) * (pc === '0' ? 5000 : 300) + 1000 });
        if (h % 17 === 0) data.push({ period: Number(per), flowCode: flow, cmdCode: cmd, partnerCode: Number(pc), partner2Code: 0,
          motCode: 1000, customsCode: 'C00', primaryValue: 1 }); // a transport-mode breakdown row that must be ignored
      }))));
      return { code: 200, body: JSON.stringify({ data }) };
    }
    if (url.indexOf('api.worldbank.org/v2/country?') >= 0) {
      // World Bank country list: every country of the test world plus aggregates that must be left out.
      const list = WORLD.map(([iso, name, region]) => ({ id: iso, name, region: { id: 'X', value: region } }))
        .concat([{ id: 'WLD', name: 'World', region: { id: 'NA', value: 'Aggregates' } },
          { id: 'EUU', name: 'European Union', region: { id: 'NA', value: 'Aggregates' } }]);
      return { code: 200, body: JSON.stringify([{ page: 1 }, list]) };
    }
    if (url.indexOf('api.worldbank.org') >= 0) {
      const part = url.split('/country/')[1].split('/')[0];
      const codes = url.split('/indicator/')[1].split('?')[0].split(';');
      const firewall = '<!DOCTYPE html><html><head><title>5xx Error Page</title></head><body>waf-block</body></html>';
      // Like the real World Bank firewall seen in testing: multi-country lists are refused; in "firewall" mode
      // some "all countries" requests are refused too (one country at a time still works); governance can be blocked.
      if (part.indexOf(';') >= 0) return { code: 502, body: firewall };
      if (env.state.wgiBlocked && codes.some(c => /^GOV_WGI/.test(c))) return { code: 502, body: firewall };
      if (part === 'all' && mode === 'firewall' && codes.some(c => hash(c) % 2 === 0)) return { code: 502, body: firewall };
      const isoList = part === 'all' ? WORLD.map(w => w[0]).concat(['WLD', 'EUU']) : [part];
      const rows = [];
      const range = url.match(/[?&]date=(\d{4}):(\d{4})/);
      if (range) {
        // A year range (newest first, as the World Bank sends it), with gaps: some years are not published.
        codes.forEach(ind => isoList.filter(iso => hash(iso + ind) % 11 !== 0).forEach(iso => {
          const last = 2019 + hash(iso) % 5;
          for (let y = Number(range[2]); y >= Number(range[1]); y--) {
            if (y > last || (y !== last && hash(iso + ind + y) % 4 === 0)) continue;
            rows.push({ indicator: { id: ind }, countryiso3code: iso, date: String(y),
              value: y === last ? (hash(iso + ind) % 900) / 10 + 0.5 : (hash(iso + ind + y) % 900) / 10 + 0.5 });
          }
        }));
        return { code: 200, body: JSON.stringify([{ page: 1 }, rows]) };
      }
      codes.forEach(ind => isoList.filter(iso => hash(iso + ind) % 11 !== 0).forEach(iso => rows.push({
        indicator: { id: ind }, countryiso3code: iso,
        value: ind === 'SP.POP.TOTL' ? 1e5 + hash(iso) % 9e7 : (hash(iso + ind) % 900) / 10 + 0.5, date: String(2019 + hash(iso) % 5) })));
      return { code: 200, body: JSON.stringify([{ page: 1 }, rows]) };
    }
    if (url.indexOf('www.imf.org/external/datamapper') >= 0) {
      if (mode === 'imfdown') return { code: 503, body: 'Service unavailable' };
      const code = url.split('/api/v1/')[1].split('?')[0];
      if (code === 'indicators') {
        return { code: 200, body: JSON.stringify({ indicators: { NGDP_RPCH: { label: 'Real GDP growth', source: 'World Economic Outlook (October 2026)' } } }) };
      }
      const vals = {};
      // IMF codes: Kosovo is UVK; aggregates such as EURO must be ignored; 2027 is a forecast that must not be used.
      WORLD.map(w => w[0]).concat(['EURO']).forEach(iso => {
        if (hash(iso + code) % 13 === 0) return;
        const k = iso === 'XKX' ? 'UVK' : iso, v = {};
        if (code === 'AI_PI') v[2023] = 0.2 + (hash(iso + code) % 600) / 1000;
        else {
          [2023, 2024, 2025].forEach(y => { v[y] = (hash(iso + code + y) % 2000) / 10 - (/BCA|GGXCNL|RPCH/.test(code) ? 60 : 0); });
          v[2027] = 9999;
        }
        vals[k] = v;
      });
      return { code: 200, body: JSON.stringify({ values: { [code]: vals } }) };
    }
    if (url.indexOf('hdr.undp.org/data-center/documentation-and-downloads') >= 0) {
      // The UNDP downloads page links each report's file (relative links, as on the real page).
      if (mode === 'hdrpagedown') return { code: 503, body: 'down' };
      const reps = ['2025_HDR/HDR25', '2026_HDR/HDR26'].concat(env.state.hdr27 ? ['2027_HDR/HDR27'] : []);
      return { code: 200, body: '<html><body>' + reps.map(r => `<a href="/sites/default/files/${r}_Composite_indices_complete_time_series.csv">CSV</a>`).join(' ') + '</body></html>' };
    }
    if (url.indexOf('hdr.undp.org') >= 0) {
      const m = url.match(/(\d{4})_HDR\/HDR\d{2}_Composite/);
      const rep = m ? Number(m[1]) : 0;
      if (!rep || (rep === 2027 && !env.state.hdr27)) return { code: 404, body: 'Not found' };
      const last = rep - 2; // each report ends two years before its own year (HDR26: data to 2024)
      const ys = []; for (let y = 2014; y <= last + (rep >= 2026 ? 1 : 0); y++) ys.push(y);
      const lines = ['iso3,country,hdicode,region,hdi_rank_' + last + ',' + ys.map(y => 'hdi_' + y).join(',') + ',hdi_f_' + last];
      WORLD.forEach(([iso, name]) => {
        if (hash(iso + 'hdi') % 9 === 0) return;
        const v = 0.4 + (hash(iso) % 550) / 1000;
        lines.push(`${iso},"${name}",High,X,1,` + ys.map(y => (y === last && hash(iso) % 5 === 0 ? '' : (v + (y - 2020) * 0.002).toFixed(3))).join(',') + ',0.5');
      });
      lines.push('ZZK.WORLD,World,,,,' + ys.map(() => '0.75').join(',') + ',');
      return { code: 200, body: lines.join('\n') };
    }
    if (url.indexOf('rplumber.ilo.org') >= 0) {
      const id = url.split('id=')[1].split('&')[0];
      const ecoIlo = { UNE_2EAP_SEX_AGE_RT_A: 'AGE_YTHADULT_YGE15', EMP_2WAP_SEX_AGE_RT_A: 'AGE_YTHADULT_YGE15', EAP_2WAP_SEX_AGE_RT_A: 'AGE_YTHADULT_YGE15',
        EAR_EMTA_SEX_CUR_NB_A: 'CUR_TYPE_USD', EAR_INEE_CUR_NB_A: 'CUR_TYPE_USD', GDP_205U_NOC_NB_A: '' };
      if (id === 'EMP_TEMP_SEX_GAI_NB_A') {
        // Employment (thousands) by sex and generative AI exposure group; 2029 is a forecast that must be ignored.
        const lines = ['ref_area,source,indicator,sex,classif1,time,obs_value,obs_status'];
        const G = ['GAI_GRADIENT_4', 'GAI_GRADIENT_3', 'GAI_GRADIENT_2', 'GAI_GRADIENT_1', 'GAI_GRADIENT_5', 'GAI_GRADIENT_X'];
        WORLD.forEach(([iso]) => {
          if (hash(iso + id) % 3 === 0) return; // about two in three countries report
          const area = iso === 'XKX' ? 'KOS' : iso;
          [2022, 2024, 2029].forEach(y => ['SEX_T', 'SEX_F', 'SEX_M'].forEach(sex => {
            const parts = G.map((g, i) => (y === 2029 ? 1 : 100 + hash(iso + g + sex + y) % (i === 0 ? 300 : 1500)));
            const tot = parts.reduce((a, b) => a + b, 0);
            lines.push(`${area},XA:1,EMP_TEMP_SEX_GAI_NB,${sex},GAI_GRADIENT_TOTAL,${y},${tot},`);
            G.forEach((g, i) => lines.push(`${area},XA:1,EMP_TEMP_SEX_GAI_NB,${sex},${g},${y},${parts[i]},${iso === 'ALB' && i === 0 ? 'U' : ''}`));
          }));
        });
        return { code: 200, body: lines.join('\n') };
      }
      if (id in ecoIlo) {
        const cls = ecoIlo[id], sexed = /_SEX_/.test(id);
        const head = ['ref_area', 'source', 'indicator'].concat(sexed ? ['sex'] : []).concat(cls ? ['classif1'] : []).concat(['time', 'obs_value']);
        const lines = [head.join(',')];
        WORLD.forEach(([iso]) => {
          if (hash(iso + id) % 5 === 0) return;
          const area = iso === 'XKX' ? 'KOS' : iso; // the ILO's code for Kosovo
          [2022, 2024, 2029].forEach(y => {
            const v = y === 2029 ? 8888 : (hash(iso + id + y) % 4000) / 10 + 1;
            const row = [area, 'XA:1', id.replace(/_A$/, '')].concat(sexed ? ['SEX_T'] : []).concat(cls ? [cls] : []).concat([y, v]);
            lines.push(row.join(','));
            if (cls) lines.push([area, 'XA:1', id.replace(/_A$/, '')].concat(sexed ? ['SEX_T'] : []).concat(['CUR_TYPE_LCU']).concat([y, v * 100]).join(','));
          });
        });
        return { code: 200, body: lines.join('\n') };
      }
      const sexed = id !== 'LAI_INDE_NOC_RT_A';
      const lines = [sexed ? 'ref_area,source,indicator,sex,classif1,time,obs_value,obs_status,note_indicator,note_source'
        : 'ref_area,source,indicator,time,obs_value,note_indicator,note_source'];
      WORLD.forEach(([iso]) => {
        if (hash(iso + id) % 4 === 0) return; // not every country reports
        [2021, 2023].forEach(y => {
          const v = id === 'SDG_N881_SEX_MIG_RT_A' ? hash(iso + y) % 3000 : (hash(iso + id + y) % 900) / 100;
          if (sexed) {
            lines.push(`${iso},FA:1,${id.replace(/_A$/, '')},SEX_T,MIG_STATUS_TOTAL,${y},${v},,,`);
            lines.push(`${iso},FA:1,${id.replace(/_A$/, '')},SEX_M,MIG_STATUS_TOTAL,${y},${v * 2},,,`);
            lines.push(`${iso},FA:1,${id.replace(/_A$/, '')},SEX_T,MIG_STATUS_MIGRANT,${y},${v * 3},,,`);
          } else {
            lines.push(`${iso},FA:1,LAI_INDE_NOC_RT,${y},${v / 4},,`);
          }
        });
      });
      if (id === 'SDG_F881_SEX_MIG_RT_A') lines.push('ZAF,FA:1,SDG_F881_SEX_MIG_RT,SEX_T,MIG_STATUS_TOTAL,2025,521,,,');
      return { code: 200, body: lines.join('\n') };
    }
    return { code: 404, body: 'unknown' };
  };
}

// ------------------------------------------------------------------
// Static checks on formulas and texts
// ------------------------------------------------------------------
function checkFormulas(env, T, label) {
  const tabs = new Set(Object.values(T.APP.sheets));
  let n = 0;
  const bad = [];
  env.state.formulas.forEach(({ sheet, cell, f }) => {
    n++;
    let depth = { '(': 0, '{': 0, '[': 0 }, inStr = false, ok = true;
    const close = { ')': '(', '}': '{', ']': '[' };
    for (let i = 0; i < f.length; i++) {
      const ch = f[i];
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (depth[ch] !== undefined) depth[ch]++;
      else if (close[ch]) { depth[close[ch]]--; if (depth[close[ch]] < 0) ok = false; }
    }
    if (inStr) bad.push(`${sheet}!${cell}: unbalanced double quotes: ${f.slice(0, 140)}`);
    if (!ok || depth['('] || depth['{'] || depth['[']) bad.push(`${sheet}!${cell}: unbalanced brackets: ${f.slice(0, 140)}`);
    const code = f.replace(/"[^"]*"/g, '""');
    if (/undefined|NaN|\[object|null/.test(f)) bad.push(`${sheet}!${cell}: bad token in ${f.slice(0, 140)}`);
    if (/\{[A-Z][A-Z_]*\}/.test(f.replace(/\{B\}/g, ''))) bad.push(`${sheet}!${cell}: unresolved {TOKEN}: ${f.slice(0, 140)}`);
    (code.match(/([A-Za-z][A-Za-z0-9_&]*)!/g) || []).forEach(m => {
      const t = m.slice(0, -1);
      if (!tabs.has(t)) bad.push(`${sheet}!${cell}: unknown tab "${t}" in ${f.slice(0, 120)}`);
    });
    (code.match(/\b(P_[A-Z_0-9]+|VA_WEIGHTS|WEIGHTS)\b/g) || []).forEach(nm => {
      if (!env.state.named[nm]) bad.push(`${sheet}!${cell}: unknown named range ${nm}`);
    });
    (code.match(/\$?[A-Z]{1,2}\$?\d+/g) || []).forEach(ref => {
      const row = Number(ref.replace(/[^0-9]/g, ''));
      if (row < 1 || row > 100000) bad.push(`${sheet}!${cell}: odd row ${ref}`);
    });
    // Functions used must be real Google Sheets functions.
    const known = ['IF', 'IFERROR', 'INDEX', 'MATCH', 'SUM', 'SUMIFS', 'SUMIF', 'COUNTIFS', 'COUNTIF', 'COUNT', 'COUNTA', 'COUNTUNIQUE',
      'FILTER', 'SORT', 'ARRAY_CONSTRAIN', 'ARRAYFORMULA', 'ISNUMBER', 'ROW', 'QUERY', 'VLOOKUP', 'TEXT', 'RANK', 'LOWER', 'SPARKLINE',
      'MAX', 'MIN', 'MAXIFS', 'MEDIAN', 'ROUND', 'TEXTJOIN', 'LEFT', 'SEARCH', 'AND', 'OR', 'TRUE', 'FALSE', 'LEN'];
    (code.match(/\b([A-Z_0-9]+)\(/g) || []).forEach(fn => {
      const name = fn.slice(0, -1);
      if (known.indexOf(name) < 0) bad.push(`${sheet}!${cell}: unknown function ${name}`);
    });
  });
  bad.slice(0, 15).forEach(b => console.log('   ' + b));
  check(bad.length === 0, `${label}: ${n} formulas have balanced brackets/quotes, real tabs, named ranges and functions (${bad.length} problems)`);
  return n;
}

function allTexts(env, skipSheets) {
  const skip = new Set(skipSheets || []);
  return env.state.texts.filter(x => !skip.has(x.sheet)).map(x => x.t)
    .concat(env.state.formulas.map(x => x.f))
    .concat(env.state.menus.map(m => m.title + ' ' + m.items.map(i => i[0]).join(' ')))
    .concat(env.state.toasts).concat(env.state.alerts);
}

function checkTexts(env, label, regionName) {
  const texts = allTexts(env);
  // Governance_Data covers every country in the world on purpose, so its country and region names are left out
  // of the "no Africa wording" check (they are data, not wording).
  const wording = allTexts(env, ['Governance_Data', 'Governance', 'Governance_Compare', 'Quality_Safety_Data', 'Quality_Safety', 'Economy_Data', 'Economy', 'AI_Jobs_Data', 'AI_and_Jobs', 'Economy_History', 'AI_Jobs_History'])
      .concat(env.state.texts.filter(x => ['Governance', 'Governance_Compare', 'Quality_Safety', 'Economy'].indexOf(x.sheet) >= 0 &&
        !/Sub-Saharan Africa|Middle East & North Africa|Nigeria/.test(x.t)).map(x => x.t));
  const emoji = texts.filter(t => /\p{Extended_Pictographic}/u.test(t.replace(/[→−–—·×÷≥≤…Σ½]/g, '')));
  emoji.slice(0, 5).forEach(t => console.log('   emoji: ' + t.slice(0, 100)));
  check(emoji.length === 0, `${label}: no emojis in ${texts.length} texts`);
  const tokens = texts.filter(t => /\{[A-Z][A-Z_]*\}/.test(t.replace(/\{B\}/g, '')));
  tokens.slice(0, 5).forEach(t => console.log('   token: ' + t.slice(0, 120)));
  check(tokens.length === 0, `${label}: no unresolved {TOKENS}`);
  const junk = texts.filter(t => /undefined|NaN|\[object Object\]/.test(t));
  junk.slice(0, 5).forEach(t => console.log('   junk: ' + t.slice(0, 120)));
  check(junk.length === 0, `${label}: no "undefined", "NaN" or "[object Object]" in texts`);
  if (regionName === 'Europe') {
    // Listing the other regions you can switch to is allowed; anything else is not.
    const afr = wording.filter(t => /Afric|AfCFTA|\bAU\b|REC\b|ECOWAS|SADC/.test(t.replace(/Available: [^.]*\./, '').replace(/e\.g\. EUROPE, AFRICA/, '')));
    afr.slice(0, 8).forEach(t => console.log('   africa wording: ' + t.slice(0, 140)));
    check(afr.length === 0, `${label}: no Africa wording anywhere in the Europe workbook`);
  }
}

function checkAbbreviations(env, T, R, label) {
  const known = new Set(T.BASE_ABBREVIATIONS.concat(R.abbreviations || []).map(a => a[0]).join(' / ').split(/[\s/]+/));
  Object.keys(T.REGIONS).forEach(k => T.REGIONS[k].countries.forEach(c => known.add(c[0])));
  WORLD.forEach(w => known.add(w[0]));
  const plain = ['OK', 'CHECK', 'INFO', 'GAP', 'NOW', 'SHOWING', 'SAMPLE', 'DATA', 'WHAT', 'YOU', 'SEE', 'HOW', 'TO', 'READ', 'IT', 'SAY',
    'LIKE', 'THIS', 'WATCH', 'OUT', 'START', 'HERE', 'NOT', 'RESET', 'DELETES', 'ALL', 'RAW', 'MATERIAL', 'LEAVES', 'PROCESSED', 'ABROAD',
    'PRODUCT', 'COMES', 'BACK', 'VALUE', 'LOST', 'FIND', 'GAPS', 'SCORE', 'WEIGHT', 'RANK', 'SELL', 'ASSUMPTION', 'ESTIMATE', 'REAL',
    'REBUILDS', 'COMTRADE', 'OWN', 'NONE', 'ON', 'OFF', 'DO', 'LOWER', 'AND', 'WHY', 'ONE', 'OR', 'IS', 'THE', 'NO', 'WLD', 'USD', 'HS',
    'SUM', 'TRUE', 'FALSE', 'ALREADY', 'A', 'B', 'C', 'D', 'E', 'G', 'I', 'J', 'K', 'N', 'M', 'S', 'U', 'V', 'W', 'X', 'Y', 'T', 'P', 'O',
    'Q', 'R', 'F', 'H', 'L', 'VA', 'KB', 'NEW', 'RCA', 'EU', 'UN', 'API', 'FAQ', 'HS2', 'HS4', 'ISO3', 'M49', 'LPI', 'GDP', 'WDI',
    'ISO', 'PDF', 'DR', 'US', 'HACCP', 'ESG', 'CET', 'FTA', 'CU', 'KPI', 'WITS', 'ITC', 'BACI', 'CEPII', 'UNCTAD', 'WTO', 'MJ', 'PPP',
    'GL', 'EDIT', 'LBMA', 'CE', 'ETS', 'FSC', 'PEFC', 'R&D', 'TCA', 'SAA', 'SAAs', 'DCFTA', 'DCFTAs', 'CEFTA', 'EFTA', 'EEA', 'CIS',
    'EAEU', 'CBAM', 'UNMIK', 'PDO', 'REACH', 'UK', 'CH', 'TR', 'UA', 'MD', 'CU', 'FTAs', 'CSV', 'WWW', 'OECD', 'XLSX', 'EDT', 'AM', 'PM',
    'DEU', 'BTC', 'FOR', 'IN', 'OF', 'BE', 'MAY', 'AS', 'AT', 'BY', 'IF', 'AN', 'IMPORTANT', 'REF', 'WHERE', 'RELATIVE',
    'NOTHING', 'INSIDE', 'TEST', 'BAD', 'ATLANTIS', 'ILOSTAT', 'LOWER', 'WGI', 'SAMPLE',
    // IMF series codes named in the Economy_Data column notes (codes, not abbreviations).
    'NGDPD', 'NGDPDPC', 'PCPIPCH'].concat(Object.keys(T.REGIONS));
  plain.forEach(p => known.add(p));
  const unknown = {};
  env.state.texts.forEach(({ t }) => {
    (t.replace(/\b[A-Z][A-Z0-9_]*(\.[A-Z0-9_]+)+\b/g, '').replace(/\b[A-Z]{1,2}\d+\b/g, '').match(/\b[A-Z][A-Z0-9&]{1,}s?\b/g) || []).forEach(w => {
      const base = w.replace(/s$/, '');
      if (!known.has(w) && !known.has(base)) unknown[w] = (unknown[w] || 0) + 1;
    });
  });
  const list = Object.keys(unknown);
  if (list.length) console.log('   capitalised words not in the abbreviations list: ' + list.join(', '));
  check(list.length === 0, `${label}: every abbreviation used is in the abbreviations list`);
}

// ------------------------------------------------------------------
// Region data checks
// ------------------------------------------------------------------
function checkRegionData(T) {
  section('Region data blocks');
  const hs2 = new Set(T.HS2.map(h => h[1]));
  Object.keys(T.REGIONS).forEach(key => {
    const R = T.REGIONS[key];
    const isos = R.countries.map(c => c[0]);
    check(new Set(isos).size === isos.length, `${key}: ISO3 codes unique`);
    check(R.countries.every(c => c.length === 10), `${key}: every country row has 10 fields`);
    check(R.countries.every(c => /^[A-Z]{3}$/.test(c[0])), `${key}: ISO3 format`);
    const m49 = R.countries.map(c => c[1]).filter(x => x !== '');
    check(new Set(m49).size === m49.length, `${key}: UN M49 codes unique`);
    const ct = R.countries.map(c => c[2]).filter(x => x !== '');
    check(new Set(ct).size === ct.length, `${key}: UN Comtrade codes unique`);
    check(R.countries.every(c => typeof c[6] === 'number' && typeof c[7] === 'number' && Math.abs(c[6]) <= 90 && Math.abs(c[7]) <= 180),
      `${key}: capital coordinates are numbers in range`);
    check(R.countries.every(c => typeof c[8] === 'boolean' && c[5]), `${key}: landlocked flag and capital name present`);
    const groups = new Set();
    R.countries.forEach(c => String(c[9]).split(/[;,]/).map(s => s.trim()).filter(String).forEach(g => groups.add(g.toUpperCase())));
    const tiers = R.tiers.map(t => t[0]);
    check(R.tiers.every(t => t[1] >= 0 && t[1] <= 1), `${key}: tier scores between 0 and 1`);
    R.agreements.forEach(a => {
      check(a.length === 6, `${key}: agreement ${a[0]} has 6 fields`);
      check(tiers.indexOf(a[2]) >= 0 && tiers.indexOf(a[2]) < tiers.length - 1, `${key}: agreement ${a[0]} uses a real tier (${a[2]})`);
      [a[3], a[4]].forEach(side => String(side).split(/[;,]/).map(s => s.trim()).filter(String).forEach(tok => {
        check(isos.indexOf(tok) >= 0 || groups.has(tok.toUpperCase()), `${key}: agreement ${a[0]} side token "${tok}" is a country or group`);
      }));
    });
    const needKeys = Object.keys(T.NEED_LABELS);
    (R.indicators || T.DEFAULT_INDICATORS).forEach(i => {
      check(i.length === 7 && (i[5] === 1 || i[5] === -1) && i[6].length === 2 && i[6][0] < i[6][1], `${key}: indicator ${i[0]} well-formed`);
      check(needKeys.indexOf(i[3]) >= 0, `${key}: indicator ${i[0]} need key ${i[3]} is known`);
    });
    const raws = {};
    R.chains.forEach((c, i) => {
      check(c.length === 8, `${key}: chain ${i + 1} has 8 fields`);
      check(typeof c[5] === 'number' && c[5] >= 1, `${key}: chain "${c[0]}" multiplier >= 1`);
      [c[2], c[3], c[4]].forEach(codes => String(codes).split(/[^0-9]+/).filter(String).forEach(code => {
        check(/^\d{4}$/.test(code) && Number(code.slice(0, 2)) >= 1 && Number(code.slice(0, 2)) <= 97 && code.slice(0, 2) !== '77',
          `${key}: chain "${c[0]}" HS4 code ${code} valid`);
      }));
      check(String(c[2]).trim() || String(c[3]).trim(), `${key}: chain "${c[0]}" has raw or semi-processed codes`);
      String(c[2]).split(/[^0-9]+/).filter(String).forEach(code => {
        check(!raws[code], `${key}: raw code ${code} used by only one chain (${c[0]} / ${raws[code] || ''})`);
        raws[code] = c[0];
      });
      c[6].split(',').map(s => s.trim()).forEach(k => check(needKeys.indexOf(k) >= 0, `${key}: chain "${c[0]}" need "${k}" is known`));
    });
    check(R.sample.producers.length === R.chains.length && R.sample.processors.length === R.chains.length,
      `${key}: sample producers/processors listed for every chain`);
    R.sample.producers.concat(R.sample.processors).forEach(list => list.forEach(iso =>
      check(isos.indexOf(iso) >= 0, `${key}: sample list uses a listed country (${iso})`)));
    Object.keys(R.sample.size).concat(Object.keys(R.sample.spec)).forEach(iso =>
      check(isos.indexOf(iso) >= 0, `${key}: sample size/spec uses a listed country (${iso})`));
    const names = R.countries.map(c => c[3]);
    ['country', 'exporter', 'importer', 'needs'].forEach(k => check(names.indexOf(R.defaults[k]) >= 0, `${key}: default ${k} is a listed country`));
    check(hs2.has(R.defaults.product), `${key}: default product is an HS2 name`);
    check(R.exampleRows.every(r => r.length === 6), `${key}: example rows have 6 columns`);
  });
  const E = T.REGIONS.EUROPE;
  check(E.countries.length === 42, 'EUROPE: 42 countries');
  const eu = E.countries.filter(c => /\bEU\b/.test(c[9])).length;
  check(eu === 27, `EUROPE: 27 EU members (found ${eu})`);
  check(E.chains.length === 25, `EUROPE: 25 value chains (found ${E.chains.length})`);
  check(T.REGIONS.AFRICA.countries.length === 54, 'AFRICA: 54 countries');
}

// ------------------------------------------------------------------
// Flows
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// Chart standards: every chart is read back and checked against the five rules.
// ------------------------------------------------------------------
const BRIGHT_RED = ['#a50e0e', '#ff0000', '#cc0000', '#e06666', '#db4437', '#ea4335'];
function chartData(sh, spec) {
  // Columns of all ranges side by side: [header, values...] per column.
  const cols = [];
  spec.ranges.forEach(p => {
    for (let c = p.c; c < p.c + p.nc; c++) {
      const col = [];
      for (let r = p.r; r < p.r + p.nr; r++) col.push(sh.cells.get(`${r},${c}`));
      cols.push(col);
    }
  });
  return cols;
}
function checkCharts(env, label) {
  let n = 0;
  const bad = [];
  env.state.sheets.forEach(s => s.__sh.charts.forEach(ch => {
    n++;
    const sh = s.__sh, spec = ch.__spec, o = spec.options, where = `${sh.name}: "${o.title}"`;
    const fail = m => bad.push(`${where}: ${m}`);
    // A fixed plot area left charts blank in real sheets: it must never be set.
    if (o.chartArea) fail('fixed chartArea set (left charts blank in real sheets)');
    // 1. Title and subtitle.
    if (typeof o.title !== 'string' || !o.title) fail('no title');
    else {
      if (!/\b(19|20)\d{2}\b|sample year/.test(o.title)) fail('title has no calendar year');
      if (!/USD|%|0–100|0–1\b|years|months|number|share|per million|per 100,000|per 10,000|median = 100/.test(o.title)) fail('title has no unit');
      if (/chosen above|\(live\)|last year|\{|\}/.test(o.title)) fail('title contains template text');
      if (o.title.length > 95) fail(`title too long (${o.title.length})`);
    }
    if (!/^Source: [^\n]+$/.test(String(o.subtitle || ''))) fail('subtitle does not start with "Source: " on one line');
    if (String(o.subtitle || '').length > 70) fail(`subtitle over 70 characters (${String(o.subtitle).length})`);
    (o.colors || []).forEach(c => { if (BRIGHT_RED.indexOf(String(c).toLowerCase()) >= 0) fail('bright red colour'); });
    const cols = chartData(sh, spec);
    // Live charts read formula results that only Google Sheets calculates; their labels are checked in evaluate.js / Sheets.
    const cats = cols[0].slice(1).filter(v => v !== undefined && v !== '' && !(typeof v === 'string' && v.charAt(0) === '='));
    const series = cols.slice(1);
    if (spec.type === 'BAR' || spec.type === 'COLUMN') {
      // 2. Data labels on every series.
      const ns = series.length;
      for (let i = 0; i < ns; i++) {
        const sr = (o.series || {})[i];
        if (!sr || sr.dataLabel !== 'value') { fail(`series ${i} has no data labels`); continue; }
        if (sr.dataLabelPlacement !== 'outsideEnd') fail(`series ${i} labels are not outsideEnd`);
        if (sr.dataLabelTextStyle.color !== '#1F2933') fail('labels are not dark text');
      }
      // 3. Legend.
      const pos = o.legend && o.legend.position;
      if (ns === 1 && pos !== 'none') fail('legend shown for one series');
      if (ns > 1 && pos !== 'top') fail('legend not at the top for several series');
      series.forEach(col => { if (typeof col[0] === 'string' && /USD|\(%\)|percent/i.test(col[0])) fail(`series name repeats a unit: ${col[0]}`); });
      // 4. Axes: zero baseline, headroom, no gridlines.
      const ax = spec.type === 'BAR' ? o.hAxis : o.vAxis;
      const vals = [];
      series.forEach(col => col.slice(1).forEach(v => { if (typeof v === 'number') vals.push(v); }));
      const dmin = vals.length ? Math.min.apply(null, vals) : 0;
      // Zero baseline: the axis starts at zero, or, when some values are below zero, leaves room for them below zero.
      if (!ax || !ax.viewWindow) fail('value axis has no view window');
      else if (dmin < 0) { if (!(ax.viewWindow.min <= dmin * 1.15)) fail(`axis min ${ax.viewWindow.min} leaves no room for ${dmin}`); }
      else if (ax.viewWindow.min !== 0) fail('value axis does not start at zero');
      const dmax = vals.length ? Math.max.apply(null, vals) : 0;
      if (dmax > 0) {
        if (!(ax.viewWindow.max >= dmax * 1.15)) fail(`axis max ${ax.viewWindow.max} is not 15% above the largest value ${dmax}`);
      }
      // A gridline count of 0 left charts blank in real sheets: gridlines must be white (invisible) instead.
      if (!ax.gridlines || ax.gridlines.count === 0 || String(ax.gridlines.color).toUpperCase() !== '#FFFFFF') fail('value-axis gridlines are not white, or have count 0');
      if (o.isStacked) fail('stacked bars (not used: they are not proven to draw in Sheets)');
      // 5. Sorting: largest first, except natural orders (score bands, indicator profiles and comparisons).
      const natural = /score band|vs median|compared|governance indicators|Points per criterion|Weight of each|enablers vs|exposure groups|women vs men|by year \d{4}–\d{4}/.test(o.title);
      // Lower-is-better rankings (work injuries) list the best, lowest value first.
      const lowerBetter = (/injuries|lowest first/i.test(o.title)) && !/vs medians/.test(o.title);
      if (!natural && cats.length > 1) {
        const tot = cats.map((c, i) => series.reduce((a, col) => a + (typeof col[i + 1] === 'number' ? col[i + 1] : 0), 0));
        const firstOnly = cats.map((c, i) => (typeof series[0][i + 1] === 'number' ? series[0][i + 1] : 0));
        const sorted = arr => arr.every((v, i) => i === 0 || arr[i - 1] >= v - 1e-9);
        const asc = arr => arr.every((v, i) => i === 0 || arr[i - 1] <= v + 1e-9);
        if (lowerBetter ? !asc(firstOnly) : (!sorted(tot) && !sorted(firstOnly) && !/Raw vs processed|Round trip|Top 12 exporters/.test(o.title))) {
          fail(lowerBetter ? 'lower-is-better ranking not sorted best (lowest) first' : 'bars not sorted largest first');
        }
      }
      // Clean category labels and room for them.
      cats.forEach(c => {
        if (String(c).length > 45) fail(`category label over 45 characters: ${c}`);
        if (/…|\.\.\./.test(String(c))) fail(`category label truncated: ${c}`);
      });
      cats.forEach(c => { if (String(c).length > 32) fail(`category label over 32 characters (Sheets would cut it): ${c}`); });
      if (spec.type === 'BAR') {
        const per = Math.max(24, ns * 17);
        if (o.height < Math.min(110 + cats.length * per, 260)) fail(`chart too short for ${cats.length} bars`);
      }
    } else if (spec.type === 'PIE') {
      if (!o.legend || o.legend.position !== 'labeled') fail('pie legend is not labelled');
    } else if (spec.type === 'SCATTER') {
      if (!o.hAxis || !o.hAxis.title || !o.vAxis || !o.vAxis.title) fail('scatter axes have no titles');
    }
  }));
  bad.slice(0, 20).forEach(b => console.log('   ' + b));
  check(n > 0 && bad.length === 0, `${label}: ${n} charts follow the five chart rules (${bad.length} problems)`);
  return n;
}


/**
 * Runs pending continuation triggers the way Google would (one run each, a minute apart) until none are left.
 * Returns the number of runs and the longest run in simulated milliseconds.
 */
function drain(env, g, max) {
  let runs = 0, longest = 0;
  const pending = () => env.state.triggers.filter(t => ['continueComtradeFetch', 'continueJob'].indexOf(t.getHandlerFunction()) >= 0);
  while (pending().length && runs < (max || 200)) {
    // Fire the earliest continuation; a safety-net trigger (8 minutes out) only fires if nothing else is left.
    const list = pending().sort((a, b) => (a.__raw.spec.after || 0) - (b.__raw.spec.after || 0));
    const t = list[0];
    env.state.clock += t.__raw.spec.after || 60000;
    env.state.noUi = true;
    const t0 = env.state.clock;
    g[t.getHandlerFunction()]();
    longest = Math.max(longest, env.state.clock - t0);
    env.state.noUi = false;
    runs++;
  }
  return { runs, longest };
}

function tabsOk(env, T, label) {
  const names = env.state.sheets.map(s => s.getName());
  const want = Object.values(T.APP.sheets);
  check(want.every(n => names.indexOf(n) >= 0), `${label}: all ${want.length} tabs exist`);
  check(names.indexOf('Sheet1') < 0, `${label}: empty Sheet1 removed`);
}

function europeFlows(T0) {
  section('EUROPE — fresh workbook, every menu flow');
  const env = createEnv({ sleepScale: 1 });
  let g = load(env, CODE, true);
  const T = g.__T;
  g.onOpen();
  check(env.state.menus[0].title === 'Europe Trade', 'menu is called "Europe Trade"');
  const menuFns = env.state.menus[0].items.map(i => i[1]);
  menuFns.forEach(fn => check(typeof g[fn] === 'function', `menu item calls an existing function: ${fn}`));

  g.quickStart();
  tabsOk(env, T, 'quick start');
  check(env.state.props.REGION === 'EUROPE', 'region stored in document properties');
  check(env.state.props.APP_VERSION === T.APP.version, 'version stored');
  const L = T.L;
  const raw = values(env, 'Raw_Trade', L.rawFirst, 6);
  check(raw.length > 10000, `sample Raw_Trade rows: ${raw.length}`);
  const isos = new Set(T.REGIONS.EUROPE.countries.map(c => c[0]));
  check(raw.every(r => isos.has(r[1]) && (r[2] === 'WLD' || isos.has(r[2]))), 'sample rows only use European countries');
  const sc = values(env, 'Scorecard', L.scoreFirst, 23);
  check(sc.length > 1000, `Scorecard rows: ${sc.length}`);
  const tiers = T.REGIONS.EUROPE.tiers.map(t => t[0]);
  const tierCount = {};
  sc.forEach(r => { const t = String(r[12]).split(':')[0]; tierCount[t] = (tierCount[t] || 0) + 1; });
  console.log('   market access in Scorecard: ' + JSON.stringify(tierCount));
  check(Object.keys(tierCount).every(t => tiers.indexOf(t) >= 0), 'every Market access label is a Europe tier');
  check(tiers.every(t => tierCount[t] > 0), 'all five Europe tiers occur in the sample Scorecard');
  const pair = (a, b) => sc.find(r => r[0] === a && r[2] === b);
  const expect = [['DEU', 'FRA', 'EU single market'], ['NOR', 'DEU', 'EEA / EFTA'], ['CHE', 'ITA', 'EEA / EFTA'], ['TUR', 'DEU', 'EU–Türkiye customs union'],
    ['GBR', 'FRA', 'Free trade agreement'], ['UKR', 'POL', 'Free trade agreement'], ['SRB', 'ALB', 'Free trade agreement'],
    ['BLR', 'POL', 'Other'], ['UKR', 'SRB', 'Other']];
  expect.forEach(([a, b, t]) => {
    const r = pair(a, b);
    if (r) check(String(r[12]).split(':')[0] === t, `${a} → ${b} market access = ${t} (got ${r[12]})`);
  });
  sc.forEach(r => {
    if (!(r[13] >= 0 && r[13] <= 1 && r[19] >= 0 && r[19] <= 1)) check(false, 'sub-scores within 0–1: ' + r.slice(0, 6).join(','));
  });
  const va = values(env, 'VA_Scorecard', L.vaFirst, 20);
  check(va.length > 50, `VA_Scorecard rows: ${va.length}`);
  check(va.every(r => r[8] >= 0 && r[8] <= 1 && r[16] >= 0 && r[16] <= 1), 'processing share and readiness within 0–1');
  const en = values(env, 'Enablers', L.enFirst, 11);
  check(en.length === 42 && en[0].length === 11, `Enablers: 42 rows × 8 indicators (+ISO, name, years)`);
  const charts = n => env.sheet(n).getCharts().length;
  check(charts('Dashboard') === 2 && charts('Charts') === 6 && charts('Value_Addition') === 3 && charts('Value_Lost_Charts') === 7,
    `charts drawn: Dashboard ${charts('Dashboard')}, Charts ${charts('Charts')}, Value_Addition ${charts('Value_Addition')}, Value_Lost_Charts ${charts('Value_Lost_Charts')}`);
  check(env.sheet('Settings').getRange(env.state.named.P_REGION.r, 2).getValue() === 'Europe', 'Settings shows Region = Europe');
  check(charts('Governance') === 2 && charts('Governance_Compare') === 1, `governance charts drawn (Governance ${charts('Governance')}, Compare ${charts('Governance_Compare')})`);
  const more = { Top_Gaps: 1, Country_View: 4, Explain_Score: 1, Country_Needs: 1, Settings: 2, Value_Chains: 1, Countries: 1, Agreements: 1, Quality_Safety: 2 };
  Object.keys(more).forEach(tab => check(charts(tab) === more[tab], `${tab} has ${more[tab]} chart(s) (found ${charts(tab)})`));
  // Picker changes update the charts in place, and their titles name the new choice.
  const cvT = g.top_('country');
  env.sheet('Country_View').getRange(cvT, 2).setValue('France');
  g.onEdit({ range: env.sheet('Country_View').getRange(cvT, 2), source: env.ss });
  const cvt = env.sheet('Country_View').getCharts().map(ch => ch.__spec.options.title);
  check(charts('Country_View') === 4 && cvt.every(t => /France/.test(t)), 'Country_View: the 4 charts are updated in place and name France');
  const tgT = g.top_('top');
  env.sheet('Top_Gaps').getRange(tgT, 2).setValue('Germany');
  g.onEdit({ range: env.sheet('Top_Gaps').getRange(tgT, 2), source: env.ss });
  check(/^Top 10 opportunities: Germany → all importers, /.test(env.sheet('Top_Gaps').getCharts()[0].__spec.options.title), 'Top_Gaps chart title names the filters');
  env.sheet('Top_Gaps').getRange(tgT, 2).setValue('All');
  g.onEdit({ range: env.sheet('Top_Gaps').getRange(tgT, 2), source: env.ss });
  const ndT = g.top_('needs');
  env.sheet('Country_Needs').getRange(ndT, 2).setValue('Serbia');
  g.onEdit({ range: env.sheet('Country_Needs').getRange(ndT, 2), source: env.ss });
  check(/^Serbia: enablers vs European median/.test(env.sheet('Country_Needs').getCharts()[0].__spec.options.title), 'Country_Needs chart names the chosen country');
  env.sheet('Settings').getRange(L.settingsWeight, 2).setValue(40);
  g.onEdit({ range: env.sheet('Settings').getRange(L.settingsWeight, 2), source: env.ss });
  const wax = env.sheet('Settings').getCharts()[0].__spec.options.hAxis.viewWindow.max;
  check(wax >= 50, `Settings weights chart follows a changed weight (axis max ${wax} for a weight of 40)`);
  env.sheet('Settings').getRange(L.settingsWeight, 2).setValue(33);
  g.onEdit({ range: env.sheet('Settings').getRange(L.settingsWeight, 2), source: env.ss });
  checkCharts(env, 'EUROPE sample data');

  section('EUROPE — live charts redraw when a picker changes; chart credit');
  const V = g.vlcLayout_();
  const vlc = env.sheet('Value_Lost_Charts');
  vlc.getRange(V.country + 1, 2).setValue('Poland');
  g.onEdit({ range: vlc.getRange(V.country + 1, 2), source: env.ss });
  const vlcTitles = vlc.getCharts().map(ch => ch.__spec.options.title);
  check(vlcTitles.filter(t => /: Poland, /.test(t)).length === 2, 'both live value-lost charts now name Poland in the title');
  check(vlc.getCharts().length === 7, 'still 7 charts on Value_Lost_Charts after the redraw');
  const credit = env.state.named.P_CREDIT;
  env.sheet('Settings').getRange(credit.r, 2).setValue('Murdock Emisembe');
  g.onEdit({ range: env.sheet('Settings').getRange(credit.r, 2), source: env.ss });
  const subs = [];
  env.state.sheets.forEach(sh => sh.__sh.charts.forEach(ch => subs.push(String(ch.__spec.options.subtitle))));
  check(subs.length > 15 && subs.every(x => / \| Chart by Murdock Emisembe$/.test(x) && x.length <= 70),
    `every chart subtitle ends with "Chart by Murdock Emisembe" and stays within 70 characters (${subs.length} charts)`);
  env.sheet('Settings').getRange(credit.r, 2).setValue('A Very Long Name For A Credit Line Here');
  g.onEdit({ range: env.sheet('Settings').getRange(credit.r, 2), source: env.ss });
  const subs2 = [];
  env.state.sheets.forEach(sh => sh.__sh.charts.forEach(ch => subs2.push(String(ch.__spec.options.subtitle))));
  check(subs2.every(x => x.length <= 70), 'a long credit is shortened so no subtitle passes 70 characters');
  env.sheet('Settings').getRange(credit.r, 2).setValue('Murdock Emisembe');
  g.onEdit({ range: env.sheet('Settings').getRange(credit.r, 2), source: env.ss });

  section('EUROPE — Governance and Governance_Compare (sample data)');
  const gT = g.top_('governance');
  const gov = env.sheet('Governance');
  const govData = values(env, 'Governance_Data', L.govFirst, 10);
  const nAll = Object.keys(T.REGIONS).reduce((a, k) => a + T.REGIONS[k].countries.length, 0);
  check(govData.length === nAll, `sample governance data for every country in the code (${govData.length} of ${nAll})`);
  check(govData.every(r => r.slice(3, 9).every(v => typeof v === 'number' && v >= 0 && v <= 100)), 'sample percentile ranks are between 0 and 100');
  gov.getRange(gT, 2, 3, 1).setValues([['Control of corruption'], ['Ukraine'], ['World (all countries)']]);
  g.onEdit({ range: gov.getRange(gT + 2, 2), source: env.ss });
  const gTitles = gov.getCharts().map(ch => ch.__spec.options.title);
  check(gTitles.some(t => /^Control of corruption in World \(all countries\), governance score 0–100, /.test(t)), 'ranking chart follows the indicator and scope pickers');
  check(gTitles.some(t => /^Ukraine vs median of World/.test(t)), 'profile chart names the chosen country and scope');
  const rank = gov.getCharts()[0].__spec;
  const rankRows = rank.ranges[0].nr - 1;
  check(rankRows <= 13, `world ranking shows the top 12 plus the chosen country (${rankRows} bars)`);
  const facts = values(env, 'Governance', 1, 1).map(r => String(r[0]));
  check(facts.some(t => /^SAMPLE data: synthetic numbers/.test(t)), 'facts warn that SAMPLE numbers must not be posted');
  check(facts.some(t => /^Ukraine: score \d/.test(t)) && facts.some(t => /^Source line for the post: World Bank, Worldwide Governance Indicators/.test(t)),
    'facts for a post name the country, its percentile and the source line');
  check(facts.some(t => /^Quality angle \(a discussion prompt, not data\): Vendor accountability/.test(t)), 'quality angle matches the chosen indicator');
  const cT = g.top_('govCompare');
  const cmp = env.sheet('Governance_Compare');
  cmp.getRange(cT, 2, 5, 1).setValues([['Europe'], ['Sub-Saharan Africa'], ['Germany'], ['Nigeria'], ['(none)']]);
  g.onEdit({ range: cmp.getRange(cT + 1, 2), source: env.ss });
  const cspec = cmp.getCharts()[0].__spec;
  check(cmp.getCharts().length === 1 && cspec.ranges[0].nc === 5, 'comparison chart has one series per selection (4 selections)');
  check(env.sheet('Governance_Compare').getRange(cspec.ranges[0].r, 15).getValue() === 'Europe (median)', 'regions are shown as their median country');
  checkCharts(env, 'EUROPE after picker changes');
  check(env.state.named.P_ACC_5 && !env.state.named.P_ACC_6, 'five access-score parameters (P_ACC_1…P_ACC_5)');

  // Explain_Score picks the top opportunity.
  const ex = env.sheet('Explain_Score').getRange(T.L.scoreHead === 0 ? 1 : 1, 1, 1, 1);
  void ex;

  section('EUROPE — compute, refresh, auto-refresh, clear');
  g.computeScorecard();
  check(values(env, 'Scorecard', L.scoreFirst, 23).length === sc.length, 'recompute gives the same number of rows');
  g.refreshData();
  check(values(env, 'Raw_Trade', L.rawFirst, 6).length === raw.length, 'Refresh (SAMPLE) regenerates the same sample');
  g.toggleAutoRefresh();
  check(env.state.triggers.filter(t => t.getHandlerFunction() === 'autoRefresh').length === 1, 'auto-refresh ON creates one monthly trigger');
  check(/^ON/.test(env.sheet('Settings').getRange(env.state.named.P_AUTO.r, 2).getValue()), 'Settings shows auto-refresh ON');
  env.state.noUi = true;
  g.autoRefresh();
  env.state.noUi = false;
  check(values(env, 'Scorecard', L.scoreFirst, 23).length > 0, 'autoRefresh handler (no UI) recomputes');
  g.toggleAutoRefresh();
  check(env.state.triggers.length === 0, 'auto-refresh OFF removes the trigger');

  section('EUROPE — update workbook keeps data and settings');
  const st = env.sheet('Settings');
  st.getRange(L.settingsWeight, 2).setValue(33);
  st.getRange(env.state.named.P_ACC_2.r, 2).setValue(0.85);
  env.sheet('Agreements').getRange(L.agrFirst + 30, 1, 1, 6).setValues([['TEST', 'Test agreement', 'Free trade agreement', 'UKR', 'SRB', 'test']]);
  const rawBefore = values(env, 'Raw_Trade', L.rawFirst, 6).length;
  g.upgradeWorkbook();
  check(values(env, 'Raw_Trade', L.rawFirst, 6).length === rawBefore, 'Raw_Trade kept');
  check(env.sheet('Settings').getRange(L.settingsWeight, 2).getValue() === 33, 'edited weight kept');
  check(env.sheet('Settings').getRange(env.state.named.P_ACC_2.r, 2).getValue() === 0.85, 'edited access score kept');
  const agr = values(env, 'Agreements', L.agrFirst, 6);
  check(agr.some(r => r[0] === 'TEST'), 'added agreement kept');
  const sc2 = values(env, 'Scorecard', L.scoreFirst, 23);
  const us = sc2.find(r => r[0] === 'UKR' && r[2] === 'SRB');
  if (us) check(/^Free trade agreement: TEST/.test(us[12]), 'the added agreement changes UKR → SRB to Free trade agreement');
  check(env.state.props.REGION === 'EUROPE', 'region unchanged after update');

  section('EUROPE — clear data, own data, empty refresh');
  g.clearRawTrade();
  check(values(env, 'Raw_Trade', L.rawFirst, 6).length === 0 && values(env, 'Raw_HS4', L.hs4First, 6).length === 0, 'clear empties Raw_Trade and Raw_HS4');
  const before = env.state.alerts.length;
  g.refreshData();
  check(env.state.alerts.slice(before).some(a => /no data yet/i.test(a)), 'Refresh with no data explains what to do');
  g.computeScorecard();
  check(env.state.alerts.slice(before).some(a => /Raw_Trade is empty/.test(a)), 'Compute with no data explains what to do');

  section('EUROPE — UN Comtrade fetch (fake API), resumes in the background');
  fakeNetwork(env, 'ok');
  let before2 = env.state.alerts.length;
  g.fetchComtradeData();
  check(env.state.alerts.slice(before2).some(a => /API key/.test(a)), 'fetch without a key asks for one');
  env.sheet('Settings').getRange(env.state.named.P_API_KEY.r, 2).setValue('test-key');
  const envSlow = env; envSlow.state.clock = 0;
  // Make each sleep cost 40 s so one run covers only a few countries and must continue by trigger.
  const origSleep = env.globals.Utilities.sleep;
  env.state.sleepCost = 40000;
  g.Utilities = env.globals.Utilities;
  const u = env.globals.Utilities.__raw;
  u.sleep = ms => { env.state.clock += Math.max(ms, 40000); };
  g.fetchComtradeData();
  const dr = drain(env, g, 80);
  const rounds = 1 + dr.runs;
  u.sleep = origSleep.__raw || (ms => { env.state.clock += ms; });
  console.log(`   fetch finished after ${rounds} runs`);
  check(rounds > 2, 'the fetch ran in several background chunks');
  const status = String(env.sheet('Settings').getRange(env.state.named.P_STATUS.r, 2).getValue());
  console.log('   status: ' + status);
  check(/^UN Comtrade \(fetched/.test(status), 'data status says UN Comtrade');
  check(/LIE \(no Comtrade code\)/.test(status) && /XKX \(no Comtrade code\)/.test(status), 'Liechtenstein and Kosovo listed as having no Comtrade code');
  const ctUrls = env.state.fetchLog.filter(u2 => /comtradeapi/.test(u2));
  check(ctUrls.some(u2 => /reporterCode=251&/.test(u2)) && ctUrls.some(u2 => /reporterCode=757&/.test(u2)) && ctUrls.some(u2 => /reporterCode=579&/.test(u2)),
    'France, Switzerland and Norway are fetched with their Comtrade codes 251, 757, 579');
  check(!ctUrls.some(u2 => /reporterCode=250&|reporterCode=756&|reporterCode=578&/.test(u2)), 'M49 codes 250/756/578 are not used for Comtrade');
  const raw2 = values(env, 'Raw_Trade', L.rawFirst, 6);
  const hs4 = values(env, 'Raw_HS4', L.hs4First, 6);
  check(raw2.length > 1000 && hs4.length > 100, `Comtrade rows written: HS2 ${raw2.length}, HS4 ${hs4.length}`);
  check(raw2.every(r => r[3] === 'X' || r[3] === 'M') && raw2.every(r => r[5] > 1), 'transport-mode breakdown rows ignored');
  check(raw2.some(r => r[1] === 'FRA') && raw2.some(r => r[2] === 'CHE'), 'Comtrade codes mapped back to ISO3 (FRA, CHE)');
  const wbStatus = String(env.sheet('Settings').getRange(env.state.named.P_WB_STATUS.r, 2).getValue());
  check(/World Bank WDI/.test(wbStatus), 'World Bank indicators fetched after Comtrade: ' + wbStatus);
  check(values(env, 'Scorecard', L.scoreFirst, 23).length > 0, 'Scorecard recomputed from Comtrade data');
  check(env.state.fetchLog.some(u2 => /country\/all\/indicator\/GB\.XPD\.RSDV\.GD\.ZS/.test(u2)) &&
    values(env, 'Enablers', L.enFirst, 11).some(r => r[0] === 'XKX' && r.slice(2, 10).some(v => typeof v === 'number')),
    'World Bank request covers the Europe indicators, and Kosovo (XKX) gets values');
  check(!env.state.fetchLog.some(u2 => /api\.worldbank\.org\/v2\/country\/[A-Z]{3};/.test(u2)), 'no multi-country World Bank requests (the firewall refuses them)');
  const govRows = values(env, 'Governance_Data', L.govFirst, 10);
  check(govRows.length === WORLD.length, `World Bank governance data for every country in the world list (${govRows.length} of ${WORLD.length}), aggregates left out`);
  check(!govRows.some(r => r[0] === 'WLD' || r[0] === 'EUU'), 'World Bank aggregates (World, European Union) are not countries');
  check(/World Bank WGI/.test(String(env.sheet('Settings').getRange(env.state.named.P_GOV_STATUS.r, 2).getValue())), 'governance status says World Bank WGI');
  check(env.state.fetchLog.some(u2 => /country\/all\/indicator\/GOV_WGI_RL\.SC\?source=3/.test(u2)), 'governance scores requested with the new WGI codes (GOV_WGI_…SC, source 3)');
  const qsRows = values(env, 'Quality_Safety_Data', L.qsFirst, 13);
  check(qsRows.length >= WORLD.length && qsRows.filter(r => typeof r[8] === 'number').length > 40, `ILO safety data loaded for every country in the world list (${qsRows.filter(r => typeof r[8] === 'number').length} with a fatal-injury rate)`);
  check(qsRows.some(r => r[0] === 'ZAF' && /check how it is counted/.test(r[12])), 'an outlier (South Africa 521 per 100,000) is flagged in the Notes column');
  check(qsRows.filter(r => typeof r[3] === 'number').length > 40, 'World Bank population loaded for certificates per million people');
  check(/ILOSTAT safety data/.test(String(env.sheet('Settings').getRange(env.state.named.P_QS_STATUS.r, 2).getValue())), 'quality and safety status says ILOSTAT');
  const scopes = env.sheet('Governance').getRange(g.top_('governance') + 2, 2).getValue();
  void scopes;
  checkCharts(env, 'EUROPE with UN Comtrade and World Bank data');

  section('EUROPE — refresh with Comtrade as source, World Bank alone, stop, bad key');
  g.refreshData();
  let r2 = 0;
  r2 = drain(env, g, 80).runs;
  check(/^UN Comtrade/.test(String(env.sheet('Settings').getRange(env.state.named.P_STATUS.r, 2).getValue())), 'Refresh (COMTRADE) re-downloads');
  g.fetchWorldBankData();
  check(/World Bank WDI/.test(String(env.sheet('Settings').getRange(env.state.named.P_WB_STATUS.r, 2).getValue())), 'menu 2d loads World Bank data');
  const enRows = values(env, 'Enablers', L.enFirst, 11);
  check(enRows.some(r => r[2] === ''), 'missing World Bank values stay blank (not zero)');
  u.sleep = ms => { env.state.clock += 300000; };
  g.fetchComtradeData();
  check(env.state.triggers.some(t => t.getHandlerFunction() === 'continueComtradeFetch'), 'a long fetch schedules a continuation');
  g.stopComtradeFetch();
  check(!env.state.triggers.some(t => t.getHandlerFunction() === 'continueComtradeFetch') && !env.state.props.CT_CURSOR, 'Stop removes the trigger and the cursor');
  u.sleep = ms => { env.state.clock += ms; };
  fakeNetwork(env, 'badkey');
  g.fetchComtradeData();
  check(/rejected/.test(String(env.sheet('Settings').getRange(env.state.named.P_STATUS.r, 2).getValue())), 'a rejected key is reported in the data status');
  fakeNetwork(env, 'ok');

  section('EUROPE — full audit and Health_Check');
  g.loadSampleData();
  g.computeScorecard();
  g.runFullAudit();
  const hc = values(env, 'Health_Check', 1, 4).map(r => String(r[0]));
  check(hc.some(t => /^Audit run .*no problems found/.test(t)), 'full audit finds no problems');

  // Broken edits on the input tabs must be reported by the audit (checks built into Code.gs).
  const agRow = L.agrFirst + 40;
  env.sheet('Agreements').getRange(agRow, 1, 1, 6).setValues([['BAD', 'Broken row', 'Customs heaven', 'EU', 'ATLANTIS', 'test']]);
  const chRow = L.chainsFirst + 30;
  env.sheet('Value_Chains').getRange(chRow, 1, 1, 8).setValues([['Bad chain', 'Metals', '7702', '', '9999', 0.5, 'magic', '']]);
  g.runFullAudit();
  const probs = values(env, 'Health_Check', 1, 4).map(r => r.join(' | '));
  check(probs.some(t => /Customs heaven/.test(t)), 'audit reports an agreement with an unknown tier');
  check(probs.some(t => /ATLANTIS/.test(t)), 'audit reports an agreement side that is not a country or group');
  check(probs.some(t => /7702/.test(t)) && probs.some(t => /multiplier below 1/.test(t)) && probs.some(t => /Unknown need "magic"/.test(t)),
    'audit reports a bad HS4 code, a multiplier below 1 and an unknown need');
  env.sheet('Agreements').getRange(agRow, 1, 1, 6).setValues([['', '', '', '', '', '']]);
  env.sheet('Value_Chains').getRange(chRow, 1, 1, 8).setValues([['', '', '', '', '', '', '', '']]);
  g.runFullAudit();
  check(values(env, 'Health_Check', 1, 4).some(r => /no problems found/.test(String(r[0]))), 'audit is clean again after removing the broken rows');

  checkFormulas(env, T, 'EUROPE');
  checkTexts(env, 'EUROPE', 'Europe');
  checkAbbreviations(env, T, T.REGIONS.EUROPE, 'EUROPE');

  section('EUROPE — reset');
  g.buildWorkbook();
  check(values(env, 'Raw_Trade', L.rawFirst, 6).length === 0, 'Reset deletes data');
  check(env.sheet('Settings').getRange(env.state.named.P_API_KEY.r, 2).getValue() === 'test-key', 'Reset keeps the API key');
  return env;
}

function switchFlow() {
  section('SWITCH REGION — Europe → Africa → Europe');
  const env = createEnv();
  const g = load(env, CODE, true);
  const T = g.__T;
  g.quickStart();
  env.sheet('Settings').getRange(T.L.settingsWeight + 2, 2).setValue(40);
  env.state.promptAnswer = 'narnia';
  g.switchRegion();
  check(env.state.props.REGION === 'EUROPE', 'an unknown region is refused');
  env.state.promptAnswer = ' africa ';
  g.switchRegion();
  check(env.state.props.REGION === 'AFRICA', 'switched to AFRICA');
  check(values(env, 'Countries', T.L.ctryFirst, 10).length === 54, 'Countries now lists 54 African countries');
  check(values(env, 'Raw_Trade', T.L.rawFirst, 6).length === 0, 'trade data cleared on switch');
  check(env.sheet('Settings').getRange(T.L.settingsWeight + 2, 2).getValue() === 40, 'weights kept on switch');
  check(env.state.named.P_ACC_4 && !env.state.named.P_ACC_5, 'Africa has four access-score parameters');
  g.onOpen();
  check(env.state.menus[env.state.menus.length - 1].title === 'Africa Trade', 'menu becomes "Africa Trade"');
  env.state.promptAnswer = 'EUROPE';
  const g2 = load(env, CODE, true); // a new execution (fresh globals), as after a reload
  g2.switchRegion();
  check(env.state.props.REGION === 'EUROPE' && values(env, 'Countries', T.L.ctryFirst, 10).length === 42, 'switched back to Europe');
}

function africaFlows() {
  section('AFRICA — same results as the Africa Trade Scorecard v3.2 (sample data)');
  const envNew = createEnv();
  envNew.state.props.REGION = 'AFRICA';
  const g = load(envNew, CODE, true);
  const T = g.__T;
  g.quickStart();
  tabsOk(envNew, T, 'Africa quick start');
  checkFormulas(envNew, T, 'AFRICA');
  checkCharts(envNew, 'AFRICA sample data');
  checkTexts(envNew, 'AFRICA', 'Africa');
  checkAbbreviations(envNew, T, T.REGIONS.AFRICA, 'AFRICA');
  g.runFullAudit();
  check(values(envNew, 'Health_Check', 1, 4).some(r => /^Audit run .*no problems found/.test(String(r[0]))), 'Africa full audit finds no problems');
  if (!OLD) { console.log('   (old Africa Code.gs not given: comparison skipped)'); return; }

  const envOld = createEnv();
  const o = load(envOld, OLD, false);
  o.quickStart();
  const O = o.__T;
  const oldSc = values(envOld, 'Scorecard', O.L.scoreFirst, 23);
  const newSc = values(envNew, 'Scorecard', T.L.scoreFirst, 23);
  check(oldSc.length === newSc.length, `same number of opportunities (old ${oldSc.length}, new ${newSc.length})`);
  let diff = 0, labelDiff = 0;
  for (let i = 0; i < Math.min(oldSc.length, newSc.length); i++) {
    for (let j = 0; j < 23; j++) {
      if (j === 12) { if (oldSc[i][j] !== newSc[i][j]) labelDiff++; continue; }
      if (oldSc[i][j] !== newSc[i][j]) { if (diff < 3) console.log(`   diff row ${i} col ${j}: ${oldSc[i][j]} vs ${newSc[i][j]}`); diff++; }
    }
  }
  check(diff === 0, `Scorecard values identical to v3.2 (${diff} differing cells)`);
  console.log(`   market-access labels that differ only in wording (EAC/ECOWAS customs-union names): ${labelDiff}`);
  const oldVa = values(envOld, 'VA_Scorecard', O.L.vaFirst || 0, 20);
  const newVa = values(envNew, 'VA_Scorecard', T.L.vaFirst, 20);
  let vdiff = 0;
  for (let i = 0; i < Math.min(oldVa.length, newVa.length); i++) {
    for (let j = 0; j < 20; j++) if (j !== 17 && j !== 18 && oldVa[i][j] !== newVa[i][j]) vdiff++;
  }
  check(oldVa.length === newVa.length && vdiff === 0, `VA_Scorecard identical to v3.2 (${oldVa.length} vs ${newVa.length} rows, ${vdiff} differing cells)`);

  section('UPDATE FROM AN OLDER VERSION — Africa v3.2 workbook, then paste the new code');
  const st = envOld.sheet('Settings');
  const oldParamRow = n => envOld.state.named[n].r;
  st.getRange(oldParamRow('P_ACC_CU'), 2).setValue(0.95);
  st.getRange(oldParamRow('P_ACC_AFCFTA'), 2).setValue(0.55);
  st.getRange(oldParamRow('P_YEAR'), 2).setValue(2023);
  st.getRange(O.L.settingsWeight + 1, 2).setValue(17);
  st.getRange(oldParamRow('P_API_KEY'), 2).setValue('kept-key');
  const oldRaw = values(envOld, 'Raw_Trade', O.L.rawFirst, 6).length;
  const oldHs4 = values(envOld, 'Raw_HS4', O.L.hs4First, 6).length;
  const oldEn = values(envOld, 'Enablers', O.L.enFirst, 10);
  const oldCtry = values(envOld, 'Countries', O.L.ctryFirst, 10);
  // Edit a membership in the old workbook: it must survive the update.
  const civRow = oldCtry.findIndex(r => r[0] === 'CIV');
  envOld.sheet('Countries').getRange(O.L.ctryFirst + civRow, 9).setValue('ECOWAS;COMESA');

  envOld.state.formulas = []; envOld.state.texts = []; envOld.state.menus = [];
  const n = load(envOld, CODE, true);
  n.onOpen();
  check(envOld.state.menus[0].title === 'Africa Trade', 'old Africa workbook opens with the "Africa Trade" menu (region detected)');
  check(envOld.state.toasts.some(t => /New code detected/.test(t) || /version 4/.test(t)), 'reminder to run Update appears');
  n.upgradeWorkbook();
  const T2 = n.__T;
  tabsOk(envOld, T2, 'after update');
  check(envOld.state.props.REGION === 'AFRICA', 'region stored as AFRICA after the update');
  check(values(envOld, 'Raw_Trade', T2.L.rawFirst, 6).length === oldRaw, `Raw_Trade kept (${oldRaw} rows)`);
  check(values(envOld, 'Raw_HS4', T2.L.hs4First, 6).length === oldHs4, `Raw_HS4 kept (${oldHs4} rows)`);
  check(values(envOld, 'Enablers', T2.L.enFirst, 10).length === oldEn.length, 'Enablers kept');
  const p = nm => envOld.sheet('Settings').getRange(envOld.state.named[nm].r, 2).getValue();
  check(p('P_ACC_1') === 0.95 && p('P_ACC_3') === 0.55, `old access scores moved to the new tiers (${p('P_ACC_1')}, ${p('P_ACC_3')})`);
  check(p('P_API_KEY') === 'kept-key', 'API key kept');
  check(p('P_REGION') === 'Africa', 'Settings shows Region = Africa');
  check(envOld.sheet('Settings').getRange(T2.L.settingsWeight + 1, 2).getValue() === 17, 'edited weight kept');
  const newCtry = values(envOld, 'Countries', T2.L.ctryFirst, 10);
  const civ = newCtry.find(r => r[0] === 'CIV');
  check(newCtry.length === 54 && civ && civ[5] === 'Yamoussoukro' && /COMESA/.test(civ[9]) && /AfCFTA/.test(civ[9]),
    'Countries converted to the new layout, capital added, edited membership kept');
  const agr = values(envOld, 'Agreements', T2.L.agrFirst, 6);
  check(agr.length === T2.REGIONS.AFRICA.agreements.length, 'Agreements tab filled with the Africa agreements');
  const upSc = values(envOld, 'Scorecard', T2.L.scoreFirst, 23);
  check(upSc.length > 0, `Scorecard recomputed after the update (${upSc.length} rows)`);
  checkFormulas(envOld, T2, 'AFTER UPDATE');
  n.runFullAudit();
  check(values(envOld, 'Health_Check', 1, 4).some(r => /^Audit run .*no problems found/.test(String(r[0]))), 'audit after update finds no problems');
}


function qualityFlows() {
  section('QUALITY AND SAFETY — sample data, ILO download, firewall fallback, ISO and WGI paste-in');
  const env = createEnv();
  const g = load(env, CODE, true);
  const T = g.__T, L = T.L;
  g.quickStart();
  const q = env.sheet('Quality_Safety');
  check(q.getCharts().length === 2, `Quality_Safety has 2 charts with sample data (${q.getCharts().length})`);
  const qT = g.top_('quality');
  q.getRange(qT, 2, 3, 1).setValues([['Fatal work injuries per 100,000 workers'], ['Poland'], ['Europe']]);
  g.onEdit({ range: q.getRange(qT, 2), source: env.ss });
  const titles = q.getCharts().map(ch => ch.__spec.options.title);
  check(titles.some(t => /^Fatal injuries per 100,000 in Europe, /.test(t)), 'the ranking follows the indicator picker: ' + titles[0]);
  const rk = q.getCharts()[0].__spec.ranges[0];
  const vals = [];
  for (let r = rk.r + 1; r < rk.r + rk.nr; r++) vals.push(q.__sh.cells.get(`${r},${rk.c + 1}`));
  check(vals.every((v, i) => i === 0 || vals[i - 1] <= v), 'for injuries (lower is better) the best, lowest value comes first');
  const lab = [];
  for (let r = rk.r + 1; r < rk.r + rk.nr; r++) lab.push(String(q.__sh.cells.get(`${r},${rk.c}`)));
  check(lab.some(x => /^Poland \(chosen\)$/.test(x)), 'the chosen country is marked "(chosen)" in the ranking');
  const facts = values(env, 'Quality_Safety', 1, 1).map(r => String(r[0]));
  check(facts.some(t => /^Quality angle \(a discussion prompt, not data\): Preventive controls/.test(t)), 'quality angle matches the chosen indicator');
  check(facts.some(t => /^SAMPLE data: synthetic numbers/.test(t)), 'facts warn not to post SAMPLE numbers');

  // ILO and population download, with the World Bank firewall refusing "all countries" for some codes.
  fakeNetwork(env, 'firewall');
  env.state.wgiBlocked = true;
  g.fetchSafetyData();
  drain(env, g);
  const rows = values(env, 'Quality_Safety_Data', L.qsFirst, 13);
  check(rows.filter(r => typeof r[8] === 'number').length > 40, 'menu 2f loads ILO safety data');
  check(rows.every(r => r[0] !== 'WLD' && r[0] !== 'EUU'), 'World Bank aggregates are not countries');
  const ukr = rows.find(r => r[0] === 'UKR');
  check(ukr && /^\d{4}(–\d{4})?$/.test(String(ukr[11])), `each country shows its ILO data years (Ukraine: ${ukr && ukr[11]})`);
  // Enablers through the firewall: "all countries" refused for some codes, one country at a time works.
  g.fetchWorldBankData();
  drain(env, g);
  check(env.state.fetchLog.some(u => /api\.worldbank\.org\/v2\/country\/[A-Z]{3}\/indicator\/[^?]*;/.test(u)), 'when "all countries" is refused, one request per country carries all the codes');
  check(/World Bank WDI/.test(String(env.sheet('Settings').getRange(env.state.named.P_WB_STATUS.r, 2).getValue())), 'enabler download succeeds through the fallback');
  const gst = String(env.sheet('Settings').getRange(env.state.named.P_GOV_STATUS.r, 2).getValue());
  check(/refused/.test(gst) && /Paste_Data/.test(gst), 'a refused governance download says so and points to Paste_Data');
  check(values(env, 'Governance_Data', L.govFirst, 10).length > 0, 'a refused download keeps the governance data already there');

  // Paste-in: ISO Survey table (with a title row and other names) and the WGI dataset.
  const P = g.pasteTop_(), pT = g.top_('paste'), ps = env.sheet('Paste_Data');
  ps.getRange(pT, 2, 2, 1).setValues([['ISO Survey: ISO 9001'], [2023]]);
  ps.getRange(P, 1, 6, 3).setValues([['ISO Survey 2023 results', '', ''], ['Country', 'certificates', 'sites'],
    ['Germany', 47482, 68000], ['Türkiye', 9000, 12000], ['Czech Republic', 11000, 13000], ['Atlantis', 5, 5]]);
  const alerts0 = env.state.alerts.length;
  g.importPastedData();
  const msg = env.state.alerts.slice(alerts0).join(' ');
  const qs2 = values(env, 'Quality_Safety_Data', L.qsFirst, 13);
  const deu = qs2.find(r => r[0] === 'DEU'), cze = qs2.find(r => r[0] === 'CZE');
  check(deu && deu[4] === 47482 && String(deu[7]) === '2023', 'ISO 9001 certificates imported for Germany with the survey year');
  check(cze && cze[4] === 11000, '"Czech Republic" is matched to Czechia (CZE)');
  check(/Not matched \(1\): Atlantis/.test(msg), 'an unknown name is listed, not guessed');
  ps.getRange(pT, 2).setValue('World Bank governance dataset (WGI)');
  ps.getRange(P, 1, 6, 6).setValues([['Economy (name)', 'Economy (code)', 'Year', 'Indicator', 'Governance estimate', 'Governance score (0-100)'],
    ['Germany', 'DEU', 2022, 'Rule of Law', 1.5, 80.1], ['Germany', 'DEU', 2023, 'Rule of Law', 1.6, 82.4],
    ['Germany', 'DEU', 2023, 'Control of Corruption', 1.8, 85.0], ['Brazil', 'BRA', 2023, 'Rule of Law', -0.3, 41.2], ['', '', '', '', '', '']]);
  g.importPastedData();
  const gov = values(env, 'Governance_Data', L.govFirst, 10);
  const gde = gov.find(r => r[0] === 'DEU'), gbr = gov.find(r => r[0] === 'BRA');
  check(gde && gde[3] === 82.4 && gde[6] === 85, 'WGI paste-in: the latest year and the 0–100 score are used (Germany rule of law 82.4)');
  check(gbr && gbr[3] === 41.2, 'WGI paste-in adds countries that were not there yet (Brazil)');
  check(/WGI imported from Paste_Data/.test(String(env.sheet('Settings').getRange(env.state.named.P_GOV_STATUS.r, 2).getValue())), 'governance status says imported from Paste_Data');
  checkCharts(env, 'QUALITY after downloads and paste-in');
  checkFormulas(env, T, 'QUALITY');
  g.runFullAudit();
  check(values(env, 'Health_Check', 1, 4).some(r => /^Audit run .*no problems found/.test(String(r[0]))), 'audit finds no problems after the new data');
  // Update keeps Quality_Safety_Data and Paste_Data in place.
  const nQs = values(env, 'Quality_Safety_Data', L.qsFirst, 13).length;
  g.upgradeWorkbook();
  drain(env, g);
  check(values(env, 'Quality_Safety_Data', L.qsFirst, 13).length === nQs, 'Update keeps Quality_Safety_Data');
  check(String(env.sheet('Paste_Data').getRange(P + 1, 2).getValue()) === 'DEU', 'Update keeps what was pasted on Paste_Data');
}

function economyFlows() {
  section('ECONOMY — explanations, sample data, every indicator, downloads (IMF, World Bank, ILO, UNDP), missing data');
  const env = createEnv();
  const g = load(env, CODE, true);
  const T = g.__T, L = T.L;
  const IND = T.ECO_INDICATORS;
  check(IND.length >= 30, `${IND.length} economic indicators`);
  check(IND.every(i => i.what && i.read && i.example && i.watch && [1, 0, -1].indexOf(i.dir) >= 0), 'every indicator has what it measures, how to read it, an example, a caveat and a direction');
  check(new Set(IND.map(i => i.label)).size === IND.length, 'indicator labels are unique (the picker finds each one)');
  const eT = g.top_('economy');
  const pageText = () => { const sh = env.sheet('Economy'); return sh.getRange(1, 1, sh.getLastRow(), 2).getValues().map(r => r.join(' ')).join('\n'); };
  // Before any data: the explanation is still shown, and the situation says what to do.
  g.buildWorkbook();
  drain(env, g);
  const ec = env.sheet('Economy');
  g.drawEconomy_();
  let txt = pageText();
  check(/What this number means: Real GDP growth/.test(txt) && /What it measures: how much more/.test(txt), 'with no data, the explanation of the chosen indicator is shown');
  check(/No economic data is loaded yet/.test(txt) && /2h/.test(txt), 'with no data, the situation line says how to load it');
  check(ec.getCharts().length === 0, 'no empty charts are drawn before data is loaded');
  // Sample data.
  g.quickStart();
  drain(env, g);
  check(ec.getCharts().length === 2, `Economy has 2 charts with sample data (${ec.getCharts().length})`);
  txt = pageText();
  check(/SAMPLE data: these are synthetic numbers/.test(txt), 'the situation warns about SAMPLE data');
  check(/^SAMPLE data: synthetic numbers for testing/m.test(txt), 'the facts warn not to post SAMPLE numbers');
  check(/4\. Profile of /.test(txt), 'the country profile is drawn');
  const pick = (label, country, scope) => {
    ec.getRange(eT, 2, 3, 1).setValues([[label], [country], [scope]]);
    g.onEdit({ range: ec.getRange(eT, 2), source: env.ss });
    return pageText();
  };
  // Every indicator draws, with its own explanation and charts that follow the chart rules.
  let missingExpl = 0, chartsBad = 0;
  IND.forEach(i => {
    const t = pick(i.label, 'Germany', 'Europe');
    if (t.indexOf(`What this number means: ${i.name}`) < 0 || t.indexOf(`Which way is better: `) < 0) missingExpl++;
    if (ec.getCharts().length !== 2 && i.sample) chartsBad++;
  });
  check(missingExpl === 0, `every indicator shows its own explanation (${missingExpl} missing)`);
  check(chartsBad === 0, `every indicator with data draws 2 charts (${chartsBad} without)`);
  // Values below zero: the axis leaves room on the left.
  pick(IND.find(i => i.key === 'balance').label, 'Germany', 'World (all countries)');
  const bal = ec.getCharts()[0].__spec.options;
  check(bal.hAxis.viewWindow.min < 0, `budget balance (deficits below zero): the axis starts below zero (${bal.hAxis.viewWindow.min})`);
  checkCharts(env, 'ECONOMY with negative values');
  // Lower is better: best (lowest) first.
  txt = pick(IND.find(i => i.key === 'unemp').label, 'Poland', 'Europe');
  const rk = ec.getCharts()[0].__spec.ranges[0];
  const vals = [];
  for (let r = rk.r + 1; r < rk.r + rk.nr; r++) vals.push(ec.__sh.cells.get(`${r},${rk.c + 1}`));
  check(vals.every((v, i) => i === 0 || vals[i - 1] <= v), 'unemployment (lower is better) ranks the lowest first');
  check(/\(lowest first\)/.test(ec.getCharts()[0].__spec.options.title), 'the title says lowest first');
  check(/Which way is better: Lower is better\./.test(txt), 'the explanation says lower is better');
  txt = pick(IND.find(i => i.key === 'inflation').label, 'Poland', 'Europe');
  check(/Neither higher nor lower is simply better/.test(txt) && /no "better" direction/.test(txt), 'inflation explains that neither direction is simply better');
  check(/Example: if inflation is 5%, the general price level is about 5% higher/.test(txt), 'the inflation example is shown');
  check(/SAMPLE data has one made-up value per country and no history/.test(txt), 'with SAMPLE data the ten-year section says there is no history (none is invented)');
  checkCharts(env, 'ECONOMY sample data');

  // Real downloads.
  fakeNetwork(env, 'firewall');
  g.fetchEconomyData();
  drain(env, g);
  const rows = values(env, 'Economy_Data', L.ecoFirst, IND.length * 2 + 4);
  const col = key => 3 + 2 * IND.findIndex(i => i.key === key);
  check(rows.length > 90, `Economy_Data covers every country in the World Bank list (${rows.length})`);
  check(rows.every(r => r[0] !== 'WLD' && r[0] !== 'EUU' && r[0] !== 'EURO'), 'aggregates are not countries');
  check(!rows.some(r => r.some(v => v === 'sample')), 'real downloads replace every SAMPLE value');
  check(!rows.some(r => r.some(v => v === 9999 || v === 8888)), 'IMF and ILO forecast years are never used');
  check(rows.filter(r => typeof r[col('growth')] === 'number').every(r => Number(r[col('growth') + 1]) <= new Date().getFullYear() - 1), 'IMF values are for last year or earlier');
  const xkx = rows.find(r => r[0] === 'XKX');
  check(xkx && typeof xkx[col('gdp')] === 'number', 'Kosovo gets IMF data although the IMF calls it UVK');
  check(xkx && typeof xkx[col('unemp')] === 'number', 'Kosovo gets ILO data although the ILO calls it KOS');
  check(rows.filter(r => typeof r[col('hdi')] === 'number').length > 60, 'the UNDP Human Development Index is loaded');
  check(rows.filter(r => typeof r[col('wage')] === 'number').every(r => r[col('wage')] < 5000), 'wages come from the US-dollar rows, not local currency');
  check(rows.filter(r => typeof r[col('gnipc')] === 'number').length > 60, 'World Bank indicators load through the firewall fallback');
  const tb = rows.find(r => typeof r[col('exports')] === 'number' && typeof r[col('imports')] === 'number' && r[col('exports') + 1] === r[col('imports') + 1]);
  check(tb && Math.abs(tb[col('tradebal')] - Math.round((tb[col('exports')] - tb[col('imports')]) * 10) / 10) < 1e-9, 'trade balance = exports minus imports for the same year');
  const st = String(env.sheet('Settings').getRange(env.state.named.P_ECO_STATUS.r, 2).getValue());
  check(/^Economic data \(fetched/.test(st) && /IMF \d+ countries/.test(st) && !/Failed/.test(st), 'the status counts countries per source: ' + st);
  txt = pick(IND.find(i => i.key === 'growth').label, 'Germany', 'Europe');
  check(!/SAMPLE data: synthetic|SAMPLE data: these are synthetic/.test(txt), 'no SAMPLE warning once real data is loaded');
  check(/IMF figures for 2025 are partly IMF estimates/.test(txt), 'recent IMF years are flagged as possible estimates');
  check(/International Monetary Fund \(IMF\), World Economic Outlook \(October 2026\)/.test(txt), 'the source line names the IMF edition');
  check(/Source: IMF World Economic Outlook/.test(String(ec.getCharts()[0].__spec.options.subtitle)), 'the chart subtitle names the IMF');
  // A country with no value.
  const none = rows.find(r => r[col('lending')] === '' && /Europe/.test(String(r[2])));
  txt = pick(IND.find(i => i.key === 'lending').label, none[1], 'Europe');
  check(new RegExp(`${none[1].replace(/[()]/g, '.')} has no value for this indicator`).test(txt) && /It is not a zero/.test(txt), `a country with no value is explained (${none[1]})`);
  txt = pick(IND.find(i => i.key === 'gdp').label, 'Germany', 'Europe');
  txt = pick(IND.find(i => i.key === 'gnipc').label, 'Germany', 'Europe');
  check(/Data years differ by country \(\d{4} to \d{4}\)/.test(txt), 'mixed data years are explained (World Bank values from different years)');
  pick(IND.find(i => i.key === 'lending').label, none[1], 'Europe');
  const reading = ec.getRange(1, 7, ec.getLastRow(), 1).getValues().map(r => String(r[0]));
  check(reading.some(t => t === 'no value for this country') && reading.some(t => /median: (better|weaker)|neither better nor worse/.test(t)),
    'the profile reads each value against the median and says "no value for this country" where one is missing');
  // Ten years of history next to the latest values.
  const HY = T.histYears_();
  const hist = values(env, 'Economy_History', L.ecoHistFirst, 15);
  const hHead = env.sheet('Economy_History').getRange(L.ecoHistHead, 1, 1, 15).getValues()[0].map(String);
  check(hHead.slice(5).join(',') === HY.map(String).join(',') && HY.length === 10 && HY[9] === new Date().getFullYear() - 1,
    `Economy_History has one column for each of the last 10 years up to last year (${hHead.slice(5).join(' ')})`);
  check(hist.length > 1000, `Economy_History holds a row per country and indicator (${hist.length} rows)`);
  check(!hist.some(r => r.slice(5).some(v => v === 9999 || v === 8888)), 'forecast years are never stored in the history');
  const hRow = (iso, key) => hist.find(r => r[0] === iso && r[2] === key);
  const multi = key => hist.filter(r => r[2] === key && r.slice(5).filter(v => typeof v === 'number').length >= 2).length;
  check(multi('growth') > 60 && multi('gnipc') > 60 && multi('unemp') > 60 && multi('hdi') > 60,
    `IMF, World Bank, ILO and UNDP each give several years per country (growth ${multi('growth')}, GNI ${multi('gnipc')}, unemployment ${multi('unemp')}, HDI ${multi('hdi')})`);
  const latestOk = rows.filter(r => typeof r[col('gnipc')] === 'number').every(r => {
    const h = hRow(r[0], 'gnipc');
    return h && h[5 + HY.indexOf(Number(r[col('gnipc') + 1]))] === r[col('gnipc')];
  });
  check(latestOk, 'the latest value on Economy_Data is the same as its year in the history');
  const tbh = hist.find(r => r[2] === 'tradebal');
  check(tbh && HY.every((y, i) => { const ex = hRow(tbh[0], 'exports'), im = hRow(tbh[0], 'imports');
    return tbh[5 + i] === '' || Math.abs(tbh[5 + i] - Math.round((ex[5 + i] - im[5 + i]) * 10) / 10) < 1e-9; }), 'the trade balance history is exports minus imports of the same year');
  const ctyRow = rows.find(r => /Europe/.test(String(r[2])) && hRow(r[0], 'gnipc') && hRow(r[0], 'gnipc').slice(5).filter(v => typeof v === 'number').length >= 3);
  const cty = ctyRow[1], ctyIso = ctyRow[0];
  txt = pick(IND.find(i => i.key === 'gnipc').label, cty, 'Europe');
  check(txt.indexOf(`3. ${cty}: GNI per person over the last 10 years (${HY[0]}–${HY[9]})`) >= 0, `section 3 shows the last 10 years for the chosen country (${cty})`);
  const trendChart = ec.getCharts().find(c => /by year \d{4}–\d{4}/.test(String(c.__spec.options.title)));
  check(!!trendChart, 'a column chart shows the chosen country year by year');
  check(/How to read it: one bar per year, oldest on the left\. From .* in \d{4} to .* in \d{4}: (up|down|no change)/.test(txt), 'the change over the period is written out in words');
  const de = hRow(ctyIso, 'gnipc');
  const gaps = de ? HY.filter((y, i) => de[5 + i] === '' && HY.slice(0, i).some((_, j) => de[5 + j] !== '') && HY.slice(i).some((_, j) => de[5 + i + j] !== '')) : [];
  check(!gaps.length || new RegExp(`No value for ${gaps.join(', ')}: .*a gap, not a zero`).test(txt), `missing years are named as gaps, not zeros (${gaps.join(', ') || 'none'})`);
  const lastDe = de ? Math.max.apply(null, HY.filter((y, i) => de[5 + i] !== '')) : 0;
  check(lastDe === HY[9] || new RegExp(`The latest year with a value is ${lastDe}: ${HY[9]} figures are not published yet`).test(txt), `a latest year before ${HY[9]} is explained (${cty}: ${lastDe})`);
  check(new RegExp(`${cty.replace(/[()]/g, '.')}, GNI per person: .* in \\d{4}, .* in \\d{4} \\((up|down|no change)`).test(txt), 'the facts for a post give the change over the period');
  const noH = rows.find(r => /Europe/.test(String(r[2])) && !hRow(r[0], 'gnipc') && r[col('gnipc')] === '');
  txt = pick(IND.find(i => i.key === 'gnipc').label, noH[1], 'Europe');
  check(txt.indexOf(`No yearly values for ${noH[1]} between ${HY[0]} and ${HY[9]}: the source does not publish this indicator`) >= 0, `a country without the indicator says so in section 3 (${noH[1]})`);
  checkCharts(env, 'ECONOMY after downloads');
  // A source that fails is named in the status and flagged on Health_Check.
  fakeNetwork(env, 'imfdown');
  g.fetchEconomyData();
  drain(env, g);
  const st2 = String(env.sheet('Settings').getRange(env.state.named.P_ECO_STATUS.r, 2).getValue());
  check(/Failed: IMF/.test(st2), 'a failed IMF download is named in the status: ' + st2.slice(0, 160));
  const kept = values(env, 'Economy_Data', L.ecoFirst, IND.length * 2 + 4);
  check(kept.filter(r => typeof r[col('growth')] === 'number').length > 60, 'IMF values already loaded are kept when the IMF download fails');
  fakeNetwork(env);
  g.fetchEconomyData();
  drain(env, g);
  check(!/Failed/.test(String(env.sheet('Settings').getRange(env.state.named.P_ECO_STATUS.r, 2).getValue())), 'a later successful download clears the failure');
  check(multiAfter(), 'a failed IMF download keeps the IMF history that was already stored');
  function multiAfter() { return values(env, 'Economy_History', L.ecoHistFirst, 15).filter(r => r[2] === 'growth').length > 60; }

  // The newest UNDP report is found by itself: an old link on Settings is replaced by the newest one on the UNDP page.
  const hdiCell = () => String(env.sheet('Settings').getRange(env.state.named.P_HDI_URL.r, 2).getValue());
  check(/2026_HDR\/HDR26_/.test(hdiCell()), 'the default UNDP link is the 2026 report');
  env.sheet('Settings').getRange(env.state.named.P_HDI_URL.r, 2).setValue('https://hdr.undp.org/sites/default/files/2025_HDR/HDR25_Composite_indices_complete_time_series.csv');
  env.state.hdr27 = true;
  g.fetchEconomyData();
  drain(env, g);
  const st3 = String(env.sheet('Settings').getRange(env.state.named.P_ECO_STATUS.r, 2).getValue());
  check(/2027_HDR\/HDR27_/.test(hdiCell()) && /UNDP: used the newest report found \(2027\)/.test(st3), 'a newer UNDP report is found, used and written to Settings: ' + st3.slice(-110));
  const hdiH = values(env, 'Economy_History', L.ecoHistFirst, 15).filter(r => r[2] === 'hdi');
  check(hdiH.some(r => typeof r[14] === 'number'), 'the newer report brings the latest HDI year into the history');
  // The UNDP page cannot be read and the Settings link is dead: the usual address pattern is tried.
  env.sheet('Settings').getRange(env.state.named.P_HDI_URL.r, 2).setValue('https://hdr.undp.org/sites/default/files/2020_HDR/broken.csv');
  fakeNetwork(env, 'hdrpagedown');
  g.fetchEconomyData();
  drain(env, g);
  const st4 = String(env.sheet('Settings').getRange(env.state.named.P_ECO_STATUS.r, 2).getValue());
  check(!/Failed: .*UNDP/.test(st4) && /HDR2\d_/.test(hdiCell()), 'with the UNDP page down, the usual address pattern still finds a report: ' + hdiCell().slice(-60));
  env.state.hdr27 = false;
}

function aiFlows() {
  section('AI AND JOBS — exposure explained, sample data, every measure, ILO and IMF downloads, honest wording');
  const env = createEnv();
  const g = load(env, CODE, true);
  const T = g.__T, L = T.L;
  const IND = T.AI_INDICATORS;
  check(IND.every(i => i.what && i.read && i.example && i.watch), 'every AI measure has what it measures, how to read it, an example and a caveat');
  const aT = g.top_('ai');
  const page = () => { const sh = env.sheet('AI_and_Jobs'); return sh.getRange(1, 1, sh.getLastRow(), 2).getValues().map(r => r.join(' ')).join('\n'); };
  g.quickStart();
  drain(env, g);
  const ai = env.sheet('AI_and_Jobs');
  check(ai.getCharts().length === 5, `AI_and_Jobs has 5 charts with sample data (${ai.getCharts().length})`);
  let txt = page();
  check(/Read this first/.test(txt) && /It is a potential, not a count of jobs lost/.test(txt), '"Read this first" says exposure is not jobs lost');
  check(/no official statistic yet counts jobs lost to AI/.test(txt), 'it says no statistic counts jobs lost to AI');
  check(/does not mean those jobs are safe from AI/.test(txt), 'it says "not elsewhere classified" does not mean safe');
  check(/SAMPLE data: these are synthetic/.test(txt), 'the situation warns about SAMPLE data');
  const all = ai.getRange(1, 1, ai.getLastRow(), 17).getValues().map(r => r.join(' ')).join('\n');
  check(/Not elsewhere classified/.test(all) && !/Not exposed/i.test(all), 'the ILO code X is labelled "Not elsewhere classified", never "not exposed"');
  check(/Keep in mind: exposure is a potential, not jobs lost/.test(txt), 'the facts repeat that exposure is not jobs lost');
  const pick = (label, country, scope) => {
    ai.getRange(aT, 2, 3, 1).setValues([[label], [country], [scope]]);
    g.onEdit({ range: ai.getRange(aT, 2), source: env.ss });
    return page();
  };
  let missing = 0;
  IND.forEach(i => { if (pick(i.label, 'Germany', 'Europe').indexOf(`What this number means: ${i.name}`) < 0) missing++; });
  check(missing === 0, `every AI measure shows its own explanation (${missing} missing)`);
  txt = pick(IND.find(i => i.key === 'unemp').label, 'Germany', 'Europe');
  check(/shown next to AI exposure for context only/.test(txt), 'unemployment is explained as context, not an effect of AI');
  check(ai.getCharts().length === 5, 'unemployment (from the Economy tab) draws on AI_and_Jobs');
  const titles = ai.getCharts().map(c => String(c.__spec.options.title));
  check(titles.some(t => /^GenAI exposure groups: Germany, % of employed/.test(t)) && titles.some(t => /women vs men: Germany/.test(t)) &&
    titles.some(t => /^GenAI exposure vs AI preparedness, Europe/.test(t)), 'the exposure-group, women-vs-men and scatter charts name the choice');
  checkCharts(env, 'AI AND JOBS sample data');

  fakeNetwork(env);
  g.fetchEconomyData();
  drain(env, g);
  g.fetchAiData();
  drain(env, g);
  const head = T.AI_HEAD, rows = values(env, 'AI_Jobs_Data', L.aiFirst, head.length);
  const col = name => head.indexOf(name);
  const c4 = head.findIndex(h => /^Highest GenAI exposure \(/.test(h)), cP = head.findIndex(h => /^AI Preparedness Index \(/.test(h));
  check(rows.length > 90 && !rows.some(r => r.some(v => v === 'sample')), `AI_Jobs_Data covers the World Bank country list with real values only (${rows.length})`);
  const withIlo = rows.filter(r => typeof r[c4] === 'number');
  check(withIlo.length > 40 && withIlo.length < rows.length, `ILO exposure data for the countries that report (${withIlo.length})`);
  const sums = withIlo.map(r => [5, 7, 9, 11, 13, 15].map(k => (typeof r[3 + (k - 5)] === 'number' ? r[3 + (k - 5)] : 0)));
  const groupCols = ['Highest GenAI exposure', 'Exposure group 3', 'Exposure group 2', 'Exposure group 1', 'Minimal exposure', 'Not elsewhere classified']
    .map(n => head.findIndex(h => h.indexOf(n + ' (') === 0));
  check(groupCols.every(i => i >= 0) && withIlo.every(r => Math.abs(groupCols.reduce((a, i) => a + r[i], 0) - 100) < 0.5), 'the six exposure groups add up to 100% of workers');
  check(withIlo.every(r => String(r[c4 + 1]) === '2024'), 'the latest year up to last year is used (2029 forecast rows ignored)');
  check(rows.some(r => r[0] === 'XKX' && typeof r[c4] === 'number') || !withIlo.length, 'Kosovo (ILO code KOS) is matched');
  const alb = rows.find(r => r[0] === 'ALB');
  check(!alb || typeof alb[c4] !== 'number' || /unreliable/.test(String(alb[head.length - 1])), 'years with ILO figures flagged unreliable get a note');
  check(rows.filter(r => typeof r[cP] === 'number').every(r => r[cP] >= 0 && r[cP] <= 1), 'the IMF AI Preparedness Index is between 0 and 1');
  const st = String(env.sheet('Settings').getRange(env.state.named.P_AI_STATUS.r, 2).getValue());
  check(/^AI and jobs data \(fetched/.test(st) && /ILO generative AI exposure \d+ countries/.test(st) && !/Failed/.test(st), 'the status counts countries per source: ' + st);
  // A country with no ILO data: the group charts are replaced by a plain explanation.
  const noIlo = rows.find(r => typeof r[c4] !== 'number' && /Europe/.test(String(r[2])));
  txt = pick(IND.find(i => i.key === 'aipi').label, noIlo[1], 'Europe & Central Asia');
  check(new RegExp(`No ILO exposure data for ${noIlo[1].replace(/[()]/g, '.')}`).test(txt), `a country with no ILO data is explained (${noIlo[1]})`);
  check(!/SAMPLE data: these are synthetic/.test(txt), 'no SAMPLE warning once real data is loaded');
  txt = pick(IND.find(i => i.key === 'g34').label, withIlo[0][1], 'World (all countries)');
  check(/Reading \(interpretation, not data\)/.test(txt), 'the exposure-vs-preparedness reading is labelled as interpretation, not data');
  const aiH = values(env, 'AI_Jobs_History', L.aiHistFirst, 15);
  check(aiH.filter(r => r[2] === 'g4' && typeof r[11] === 'number' && typeof r[13] === 'number').length > 40, 'AI_Jobs_History keeps every ILO survey year (2022 and 2024)');
  check(/3\. .*: Exposure groups 3–4 over the last 10 years/.test(txt) && /From .* in 2022 to .* in 2024/.test(txt), 'section 3 shows exposure groups 3–4 for each survey year');
  check(/No value for 2023: .*a gap, not a zero/.test(txt), 'a year between two surveys is named as a gap');
  check(ai.getCharts().length === 6, `AI_and_Jobs has 6 charts with real data, including the year-by-year chart (${ai.getCharts().length})`);
  check(!/AI Preparedness Index of/.test(txt) || /AI Preparedness Index of \d\.\d\d\. Medians of the \d+ countries in World \(all countries\) that have both figures/.test(txt),
    'the preparedness index is shown with two decimals and the scatter medians say which countries they cover');
  const pts = rows.filter(r => typeof r[cP] === 'number');
  txt = pick(IND.find(i => i.key === 'aipi').label, pts[0][1], 'World (all countries)');
  check(new RegExp(`${pts[0][1].replace(/[()]/g, '.')}: \\d\\.\\d\\d \\(scale 0–1\\)`).test(txt), 'the AI Preparedness Index keeps two decimals in the text, as in the table');
  check(/Only one year is available \(2023: .*\), so there is no change over time to show\. The IMF has published this index for 2023 only\./.test(txt), 'the one-year AI Preparedness Index says there is no trend');
  checkCharts(env, 'AI AND JOBS after downloads');
}

function timingFlows() {
  section('TIMING — no single run near Google\'s 6-minute limit (simulated cost per Apps Script call)');
  const LIMIT = 6 * 60 * 1000, SAFE = 5 * 60 * 1000;
  const env = createEnv({ cost: true });
  const g = load(env, CODE, true);
  const T = g.__T;
  const run = (label, fn) => {
    const t0 = env.state.clock;
    fn();
    const first = env.state.clock - t0;
    const dr = drain(env, g);
    const longest = Math.max(first, dr.longest);
    const total = env.state.clock - t0;
    console.log(`   ${label}: ${1 + dr.runs} runs, longest ${(longest / 1000).toFixed(0)} s, total ${(total / 1000).toFixed(0)} s (incl. waits)`);
    check(longest < SAFE, `${label}: every run stays under 5 minutes (longest ${(longest / 1000).toFixed(0)} s; Google stops at ${LIMIT / 60000})`);
    check(!env.state.props.JOB_STATE, `${label}: the job finished and cleaned up`);
    check(!env.state.triggers.some(t => t.getHandlerFunction() === 'continueJob'), `${label}: no job triggers left behind`);
    check(/^Done/.test(String(env.sheet('Settings').getRange(env.state.named.P_BUILD.r, 2).getValue())), `${label}: Settings shows "Done"`);
    return { runs: 1 + dr.runs, longest, total };
  };
  // What one run used to cost: the whole Quick start in a single execution.
  const q = run('Quick start', () => g.quickStart());
  check(q.runs > 1, `Quick start now runs in ${q.runs} steps-runs instead of one`);
  check(values(env, 'Scorecard', T.L.scoreFirst, 23).length > 1000 && env.sheet('Charts').getCharts().length === 6, 'Quick start result is complete (Scorecard and charts)');
  // Picker redraws run as a simple trigger, which Google stops after 30 seconds.
  const edit = (label, sheet, row, value) => {
    const sh = env.sheet(sheet);
    if (value !== undefined) sh.getRange(row, 2).setValue(value);
    const t0 = env.state.clock;
    g.onEdit({ range: sh.getRange(row, 2), source: env.ss });
    const ms = env.state.clock - t0;
    console.log(`   onEdit ${label}: ${(ms / 1000).toFixed(1)} s`);
    check(ms < 25 * 1000, `onEdit ${label} finishes within Google's 30-second simple-trigger limit (${(ms / 1000).toFixed(1)} s)`);
  };
  edit('Value_Lost_Charts picker', 'Value_Lost_Charts', g.vlcLayout_().country + 1, 'Poland');
  edit('Governance picker', 'Governance', g.top_('governance') + 1, 'Poland');
  edit('Governance_Compare picker', 'Governance_Compare', g.top_('govCompare'), undefined);
  edit('Quality_Safety picker', 'Quality_Safety', g.top_('quality') + 1, 'Poland');
  edit('Economy picker', 'Economy', g.top_('economy') + 1, 'Poland');
  edit('AI_and_Jobs picker (5 charts)', 'AI_and_Jobs', g.top_('ai') + 1, 'Poland');
  edit('AI_and_Jobs region change (5 charts)', 'AI_and_Jobs', g.top_('ai') + 2, 'World (all countries)');
  edit('Country_View picker (4 charts)', 'Country_View', g.top_('country'), 'France');
  edit('Top_Gaps filter', 'Top_Gaps', g.top_('top'), 'Germany');
  edit('Explain_Score picker', 'Explain_Score', g.top_('explain'), 'France');
  edit('Country_Needs picker', 'Country_Needs', g.top_('needs'), 'Poland');
  edit('Settings weight', 'Settings', T.L.settingsWeight, 30);
  const toastsBefore = env.state.toasts.length;
  edit('Chart credit', 'Settings', env.state.named.P_CREDIT.r, 'Murdock Emisembe');
  check(env.state.toasts.slice(toastsBefore).some(t => /Apply chart credit to all charts/.test(t)), 'when not every chart fits in 20 seconds, a message points to the menu item');
  g.applyChartCredit();
  const subs = [];
  env.state.sheets.forEach(sh => sh.__sh.charts.forEach(ch => subs.push(String(ch.__spec.options.subtitle))));
  check(subs.every(x => / \| Chart by Murdock Emisembe$/.test(x)), 'menu "Apply chart credit to all charts" updates every chart');
  const rawN = values(env, 'Raw_Trade', T.L.rawFirst, 6).length;
  run('Update workbook', () => g.upgradeWorkbook());
  check(values(env, 'Raw_Trade', T.L.rawFirst, 6).length === rawN, 'Update kept every Raw_Trade row in place');
  check(!env.sheet('_Update_Backup'), 'the hidden backup tab is removed after the update');
  run('Compute', () => g.computeScorecard());
  fakeNetwork(env, 'firewall');
  run('Economic indicators download (2h, World Bank firewall fallback)', () => g.fetchEconomyData());
  run('AI and jobs download (2i)', () => g.fetchAiData());
  // With real data the tabs also draw the year-by-year chart (one chart more than with SAMPLE data).
  edit('Economy picker, real data with 10-year history (3 charts)', 'Economy', g.top_('economy') + 1, 'Germany');
  edit('AI_and_Jobs picker, real data (6 charts)', 'AI_and_Jobs', g.top_('ai') + 1, 'Germany');
  edit('AI_and_Jobs region change, real data (6 charts)', 'AI_and_Jobs', g.top_('ai') + 2, 'Europe & Central Asia');
  env.state.promptAnswer = 'AFRICA';
  run('Switch region', () => g.switchRegion());
  check(env.state.props.REGION === 'AFRICA' && values(env, 'Countries', T.L.ctryFirst, 10).length === 54, 'Switch region finished (54 countries)');

  if (OLD) {
    const envOld = createEnv({ cost: true });
    const o = load(envOld, OLD, false);
    o.quickStart();
    const before = envOld.state.clock;
    console.log(`   the Africa v3.2 Quick start, all in one run, would take about ${(before / 1000).toFixed(0)} s in this cost model`);
    const n2 = load(envOld, CODE, true);
    const t0 = envOld.state.clock;
    n2.upgradeWorkbook();
    const first = envOld.state.clock - t0;
    const dr = drain(envOld, n2);
    const longest = Math.max(dr.longest, first);
    console.log(`   Update from Africa v3.2: ${1 + dr.runs} runs, total ${((envOld.state.clock - t0) / 1000).toFixed(0)} s`);
    check(!envOld.state.props.JOB_STATE && envOld.state.props.REGION === 'AFRICA', 'update from Africa v3.2 finished in steps and stayed Africa');
    check(longest < SAFE, `update from Africa v3.2: every continuation run under 5 minutes (longest ${(longest / 1000).toFixed(0)} s)`);
  }
}

// ------------------------------------------------------------------
const t0 = load(createEnv(), CODE, true).__T;
setWorld(t0);
checkRegionData(t0);
europeFlows(t0);
switchFlow();
africaFlows();
qualityFlows();
economyFlows();
aiFlows();
timingFlows();

section('Apps Script members used (all on the whitelist of real methods)');
console.log('   ' + Object.keys(calls).sort().join(', '));
console.log(`\n${passes} checks passed, ${failures} failed.`);
process.exit(failures ? 1 : 0);
