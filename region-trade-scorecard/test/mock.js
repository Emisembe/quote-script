/**
 * Minimal in-memory mock of the Apps Script services used by Code.gs.
 * Every mock object is wrapped in a Proxy that only allows methods that exist in the real
 * Apps Script API (listed in REAL below). Calling anything else throws, so a typo or an
 * invented method fails the test instead of failing later in Google Sheets.
 *
 * Sheet formulas are NOT evaluated (a formula cell reads back as ''). They are collected so
 * the tests can check brackets, quotes, sheet names and named ranges.
 */
'use strict';

// Real Apps Script methods / properties per class (subset used by Code.gs).
const REAL = {
  SpreadsheetApp: ['getActive', 'getActiveSpreadsheet', 'getUi', 'newTextStyle', 'newRichTextValue', 'newDataValidation',
    'newConditionalFormatRule', 'WrapStrategy', 'BorderStyle', 'GroupControlTogglePosition'],
  Spreadsheet: ['getSheetByName', 'insertSheet', 'setActiveSheet', 'moveActiveSheet', 'deleteSheet', 'getSheets', 'toast',
    'getRangeByName', 'setNamedRange', 'removeNamedRange', 'getName'],
  Sheet: ['getRange', 'getMaxRows', 'getMaxColumns', 'getLastRow', 'getLastColumn', 'insertRowsAfter', 'setColumnWidth',
    'setRowHeight', 'setRowHeights', 'setFrozenRows', 'setFrozenColumns', 'setHiddenGridlines', 'setTabColor', 'getCharts',
    'removeChart', 'insertChart', 'updateChart', 'newChart', 'clear', 'clearConditionalFormatRules', 'setConditionalFormatRules',
    'getRowGroup', 'setRowGroupControlPosition', 'insertColumnsAfter', 'getRangeList', 'activate', 'getName', 'insertRowsBefore', 'deleteRows', 'hideSheet'],
  Range: ['setValue', 'setValues', 'getValue', 'getValues', 'getDisplayValues', 'setFormula', 'setFormulas', 'setNote', 'setNotes',
    'clearNote', 'setBackground', 'setFontWeight', 'setFontColor', 'setFontSize', 'setFontStyle', 'setWrap', 'setWrapStrategy',
    'setHorizontalAlignment', 'setVerticalAlignment', 'setNumberFormat', 'merge', 'breakApart', 'clear', 'clearContent',
    'clearDataValidations', 'setDataValidation', 'insertCheckboxes', 'setBorder', 'setRichTextValue', 'shiftRowGroupDepth',
    'getA1Notation', 'activate', 'getRow', 'getColumn', 'getNumRows', 'getNumColumns', 'getSheet',
    'setRichTextValues', 'setBackgrounds', 'mergeAcross', 'setNumberFormats'],
  RowGroup: ['remove'],
  RangeList: ['setFontWeight', 'setFontSize', 'setFontColor', 'setFontStyle', 'setBackground', 'setVerticalAlignment', 'getRanges'],
  Ui: ['createMenu', 'alert', 'prompt', 'ButtonSet', 'Button'],
  Menu: ['addItem', 'addSeparator', 'addToUi'],
  PromptResponse: ['getResponseText', 'getSelectedButton'],
  TextStyleBuilder: ['setBold', 'setItalic', 'setFontSize', 'setForegroundColor', 'build'],
  RichTextValueBuilder: ['setText', 'setTextStyle', 'build'],
  DataValidationBuilder: ['requireValueInList', 'setAllowInvalid', 'build'],
  ConditionalFormatRuleBuilder: ['setGradientMaxpoint', 'setGradientMinpoint', 'setRanges', 'whenFormulaSatisfied',
    'whenTextStartsWith', 'whenTextEqualTo', 'setBackground', 'setFontColor', 'build'],
  EmbeddedChartBuilder: ['setChartType', 'addRange', 'clearRanges', 'setNumHeaders', 'setOption', 'setPosition', 'build'],
  EmbeddedChart: ['getOptions', 'modify', 'getContainerInfo'],
  ChartOptions: ['get'],
  ContainerInfo: ['getAnchorRow', 'getAnchorColumn'],
  PropertiesService: ['getDocumentProperties'],
  Properties: ['getProperty', 'setProperty', 'deleteProperty'],
  ScriptApp: ['newTrigger', 'getProjectTriggers', 'deleteTrigger'],
  TriggerBuilder: ['timeBased'],
  ClockTriggerBuilder: ['after', 'onMonthDay', 'atHour', 'create'],
  Trigger: ['getHandlerFunction'],
  UrlFetchApp: ['fetch'],
  HTTPResponse: ['getResponseCode', 'getContentText'],
  Utilities: ['formatDate', 'sleep', 'parseCsv'],
  Session: ['getScriptTimeZone'],
  Charts: ['ChartType'],
};

const calls = {}; // class.method → count (for the report)

// Optional cost model: simulated milliseconds per Apps Script call, so tests can check that no single run
// gets near Google's 6-minute limit. Set by createEnv({ cost: true }).
let costHook = null;
const COST_MS = {
  'Sheet.insertChart': 1500, 'Sheet.removeChart': 300, 'Sheet.updateChart': 800,
  'Spreadsheet.insertSheet': 400, 'Spreadsheet.deleteSheet': 300, 'Spreadsheet.moveActiveSheet': 150,
  'Sheet.clear': 80, 'Sheet.setRowHeights': 40, 'Sheet.insertRowsAfter': 60, 'Sheet.insertRowsBefore': 60, 'Sheet.deleteRows': 60,
  'UrlFetchApp.fetch': 1500,
};
const CHEAP = new Set(['Properties', 'PropertiesService', 'ScriptApp', 'TriggerBuilder', 'ClockTriggerBuilder', 'Trigger',
  'Utilities', 'Session', 'Charts', 'TextStyleBuilder', 'RichTextValueBuilder', 'DataValidationBuilder',
  'ConditionalFormatRuleBuilder', 'EmbeddedChartBuilder', 'ChartOptions', 'ContainerInfo', 'PromptResponse', 'Menu', 'Ui']);
function costOf(kind, prop) {
  const k = `${kind}.${prop}`;
  if (COST_MS[k] !== undefined) return COST_MS[k];
  if (CHEAP.has(kind)) return 0;
  if (kind === 'Sheet' && prop === 'getRange') return 1;
  if (kind === 'Range') return /^(get|set|clear|insert|merge|break)/.test(prop) ? 25 : 2;
  return 10;
}

function strict(kind, target) {
  const allowed = new Set(REAL[kind]);
  return new Proxy(target, {
    get(t, prop) {
      if (typeof prop === 'symbol' || prop === 'then' || prop === 'toJSON' || prop === 'inspect') return t[prop];
      if (prop === '__raw') return t;
      if (String(prop).startsWith('__')) return t[prop]; // mock-internal fields, never used by Code.gs
      if (!allowed.has(prop)) throw new Error(`Not a real Apps Script member (or not whitelisted): ${kind}.${String(prop)}`);
      if (!(prop in t)) throw new Error(`Mock does not implement ${kind}.${String(prop)}`);
      calls[`${kind}.${prop}`] = (calls[`${kind}.${prop}`] || 0) + 1;
      if (costHook) costHook(kind, prop);
      return t[prop];
    },
  });
}

function colLetter(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function createEnv(opts) {
  opts = opts || {};
  costHook = null;
  const state = {
    sheets: [], named: {}, props: {}, triggers: [], toasts: [], alerts: [], formulas: [], texts: [],
    menus: [], clock: 0, fetchLog: [], chartsBuilt: 0,
    confirmAnswer: true, promptAnswer: '', fetchHandler: null,
  };

  function sheetObj(name) {
    const sh = { name, cells: new Map(), maxRows: 1000, maxCols: 26, charts: [], frozen: 0, groups: 0 };
    const api = {};
    const key = (r, c) => r + ',' + c;
    const rangeObj = (r, c, nr, nc) => {
      if (!(r >= 1 && c >= 1 && nr >= 1 && nc >= 1)) throw new Error(`Bad range on ${name}: ${r},${c},${nr},${nc}`);
      if (r + nr - 1 > sh.maxRows || c + nc - 1 > sh.maxCols) {
        throw new Error(`Range outside the sheet ${name}: rows ${r}-${r + nr - 1} of ${sh.maxRows}, cols ${c}-${c + nc - 1} of ${sh.maxCols}`);
      }
      const R = {};
      const each = fn => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) fn(r + i, c + j, i, j); };
      const put = (rr, cc, v) => {
        if (v === undefined) throw new Error(`undefined written to ${name}!${colLetter(cc)}${rr}`);
        if (typeof v === 'number' && !isFinite(v)) throw new Error(`Non-finite number written to ${name}!${colLetter(cc)}${rr}`);
        if (typeof v === 'string' && v.charAt(0) === '=') state.formulas.push({ sheet: name, cell: colLetter(cc) + rr, f: v });
        else if (typeof v === 'string' && v) state.texts.push({ sheet: name, cell: colLetter(cc) + rr, t: v });
        if (v === '' || v === null) sh.cells.delete(key(rr, cc)); else sh.cells.set(key(rr, cc), v);
      };
      const read = (rr, cc) => {
        const v = sh.cells.get(key(rr, cc));
        if (v === undefined) return '';
        if (typeof v === 'string' && v.charAt(0) === '=') return '';
        return v;
      };
      const self = () => proxy;
      R.setValue = v => { put(r, c, v); return self(); };
      R.setValues = vals => {
        state.clock += state.cellCost * nr * nc;
        if (!Array.isArray(vals) || vals.length !== nr) throw new Error(`setValues: ${vals && vals.length} rows for a ${nr}-row range on ${name}`);
        vals.forEach((row, i) => {
          if (row.length !== nc) throw new Error(`setValues: row ${i} has ${row.length} cells for a ${nc}-column range on ${name}`);
        });
        each((rr, cc, i, j) => put(rr, cc, vals[i][j]));
        return self();
      };
      R.setFormula = f => {
        if (typeof f !== 'string' || f.charAt(0) !== '=') throw new Error(`setFormula without "=": ${f}`);
        put(r, c, f); return self();
      };
      R.setFormulas = fs => { each((rr, cc, i, j) => put(rr, cc, fs[i][j])); return self(); };
      R.getValue = () => read(r, c);
      R.getValues = () => {
        state.clock += state.cellCost * nr * nc; const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(read(r + i, c + j)); out.push(row); } return out; };
      R.getDisplayValues = () => R.getValues().map(row => row.map(v => String(v)));
      R.setNote = n => { if (n) state.texts.push({ sheet: name, cell: 'note', t: String(n) }); return self(); };
      R.setNotes = ns => {
        if (ns.length !== nr || ns[0].length !== nc) throw new Error(`setNotes size mismatch on ${name}: ${ns.length}x${ns[0].length} vs ${nr}x${nc}`);
        ns.forEach(row => row.forEach(n => { if (n) state.texts.push({ sheet: name, cell: 'note', t: String(n) }); }));
        return self();
      };
      ['clearNote', 'setBackground', 'setFontWeight', 'setFontColor', 'setFontSize', 'setFontStyle', 'setWrap', 'setWrapStrategy',
        'setHorizontalAlignment', 'setVerticalAlignment', 'setNumberFormat', 'merge', 'breakApart', 'clearDataValidations',
        'setDataValidation', 'setBorder', 'activate'].forEach(m => { R[m] = () => self(); });
      R.shiftRowGroupDepth = () => { sh.groups++; return self(); };
      R.clear = () => { each((rr, cc) => sh.cells.delete(key(rr, cc))); return self(); };
      R.clearContent = R.clear;
      R.insertCheckboxes = () => { each((rr, cc) => { const v = sh.cells.get(key(rr, cc)); if (v === undefined || v === '') sh.cells.set(key(rr, cc), false); }); return self(); };
      R.setRichTextValue = rt => { put(r, c, rt.text); return self(); };
      R.setRichTextValues = rts => {
        if (rts.length !== nr || rts[0].length !== nc) throw new Error(`setRichTextValues size mismatch on ${name}`);
        each((rr, cc, i, j) => put(rr, cc, rts[i][j].text));
        return self();
      };
      R.setBackgrounds = bgs => {
        if (bgs.length !== nr || bgs.some(row => row.length !== nc)) throw new Error(`setBackgrounds size mismatch on ${name}`);
        return self();
      };
      R.mergeAcross = () => self();
      R.setNumberFormats = f => {
        if (f.length !== nr || f.some(row => row.length !== nc)) throw new Error(`setNumberFormats size mismatch on ${name}`);
        return self();
      };
      R.getA1Notation = () => (nr === 1 && nc === 1 ? colLetter(c) + r : `${colLetter(c)}${r}:${colLetter(c + nc - 1)}${r + nr - 1}`);
      R.getRow = () => r; R.getColumn = () => c; R.getNumRows = () => nr; R.getNumColumns = () => nc;
      R.getSheet = () => proxy_sheet;
      R.__pos = { sheet: name, r, c, nr, nc };
      const proxy = strict('Range', R);
      return proxy;
    };
    api.getRange = (r, c, nr, nc) => {
      if (typeof r === 'string') throw new Error('getRange(A1 string) not used by the mock');
      return rangeObj(r, c, nr || 1, nc || 1);
    };
    api.getMaxRows = () => sh.maxRows;
    api.getMaxColumns = () => sh.maxCols;
    api.getLastRow = () => { let m = 0; sh.cells.forEach((v, k) => { const rr = Number(k.split(',')[0]); if (rr > m) m = rr; }); return m; };
    api.getLastColumn = () => { let m = 0; sh.cells.forEach((v, k) => { const cc = Number(k.split(',')[1]); if (cc > m) m = cc; }); return m; };
    const shiftRows = (from, by) => {
      const moved = new Map();
      sh.cells.forEach((v, k) => {
        const [rr, cc] = k.split(',').map(Number);
        if (rr >= from) moved.set((rr + by) + ',' + cc, v);
        else moved.set(k, v);
      });
      sh.cells = moved;
    };
    api.insertRowsBefore = (before, n) => { shiftRows(before, n); sh.maxRows += n; return proxy_sheet; };
    api.deleteRows = (start, n) => {
      Array.from(sh.cells.keys()).forEach(k => { const rr = Number(k.split(',')[0]); if (rr >= start && rr < start + n) sh.cells.delete(k); });
      shiftRows(start + n, -n);
      sh.maxRows -= n;
      return proxy_sheet;
    };
    api.hideSheet = () => { sh.hidden = true; return proxy_sheet; };
    api.insertRowsAfter = (after, n) => { if (after !== sh.maxRows) throw new Error('insertRowsAfter only at the end in the mock'); sh.maxRows += n; return proxy_sheet; };
    api.insertColumnsAfter = (after, n) => { if (after !== sh.maxCols) throw new Error('insertColumnsAfter only at the end in the mock'); sh.maxCols += n; return proxy_sheet; };
    api.getRangeList = a1s => {
      const col = l => { let c = 0; for (const ch of l) c = c * 26 + ch.charCodeAt(0) - 64; return c; };
      const ranges = a1s.map(a => {
        const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(a);
        if (!m) throw new Error('getRangeList: A1 cells or ranges only in the mock: ' + a);
        const r1 = Number(m[2]), c1 = col(m[1]), r2 = m[3] ? Number(m[4]) : r1, c2 = m[3] ? col(m[3]) : c1;
        if (r2 < r1 || c2 < c1) throw new Error('getRangeList: reversed range ' + a);
        return api.getRange(r1, c1, r2 - r1 + 1, c2 - c1 + 1);
      });
      // Styles are applied to every range, without billing each range as a separate call (one RangeList call in Apps Script).
      const RL = {}; ['setFontWeight', 'setFontSize', 'setFontColor', 'setFontStyle', 'setBackground', 'setVerticalAlignment'].forEach(k => {
        RL[k] = v => { ranges.forEach(r => { if (typeof r.__raw[k] === 'function') r.__raw[k](v); }); return proxyRL; };
      }); RL.getRanges = () => ranges;
      const proxyRL = strict('RangeList', RL); return proxyRL;
    };
    ['setColumnWidth', 'setRowHeight', 'setRowHeights', 'setFrozenColumns', 'setHiddenGridlines', 'setTabColor',
      'clearConditionalFormatRules', 'setConditionalFormatRules', 'setRowGroupControlPosition'].forEach(m => { api[m] = () => proxy_sheet; });
    api.setFrozenRows = n => { sh.frozen = n; return proxy_sheet; };
    api.getCharts = () => sh.charts.slice();
    api.removeChart = ch => { sh.charts = sh.charts.filter(x => x !== ch); };
    api.insertChart = ch => { if (!ch || !ch.__chart) throw new Error('insertChart needs a built chart'); sh.charts.push(ch); state.chartsBuilt++; };
    api.updateChart = ch => {
      if (!ch || !ch.__chart || !ch.__from) throw new Error('updateChart needs a chart built with modify()');
      const i = sh.charts.indexOf(ch.__from);
      if (i < 0) throw new Error('updateChart: the original chart is not on this sheet');
      sh.charts[i] = ch;
    };
    api.newChart = () => chartBuilder(name);
    api.clear = () => { sh.cells.clear(); return proxy_sheet; };
    api.getRowGroup = () => { if (sh.groups > 0) { return strict('RowGroup', { remove: () => { sh.groups = 0; } }); } return null; };
    api.activate = () => { state.active = name; return proxy_sheet; };
    api.getName = () => sh.name;
    api.__sh = sh;
    const proxy_sheet = strict('Sheet', api);
    return proxy_sheet;
  }

  function chartBuilder(sheetName, from) {
    const c = from ? JSON.parse(JSON.stringify(from.__spec)) : { ranges: [], options: {}, type: null, pos: null };
    const b = {};
    b.setChartType = t => { if (!t) throw new Error('chart type undefined'); c.type = t; return proxy; };
    b.addRange = r => { if (!r || !r.__pos) throw new Error('addRange needs a Range'); c.ranges.push(r.__pos); return proxy; };
    b.setNumHeaders = () => proxy;
    b.clearRanges = () => { c.ranges = []; return proxy; };
    b.setOption = (k, v) => { if (v === undefined) throw new Error(`chart option ${k} undefined`); c.options[k] = v; return proxy; };
    b.setPosition = (r, col) => { c.pos = [r, col]; return proxy; };
    b.build = () => {
      if (!c.type || !c.ranges.length || !c.pos) throw new Error(`Incomplete chart on ${sheetName}`);
      c.ranges.forEach(p => { if (p.sheet !== sheetName) throw new Error(`Chart on ${sheetName} uses data from ${p.sheet}`); });
      const chart = {
        __chart: true, __sheet: sheetName, __spec: c, __from: from || null,
        getOptions: () => strict('ChartOptions', { get: k => (k in c.options ? c.options[k] : null) }),
        modify: () => chartBuilder(sheetName, proxyChart),
        getContainerInfo: () => strict('ContainerInfo', { getAnchorRow: () => c.pos[0], getAnchorColumn: () => c.pos[1] }),
      };
      const proxyChart = strict('EmbeddedChart', chart);
      return proxyChart;
    };
    const proxy = strict('EmbeddedChartBuilder', b);
    return proxy;
  }

  const ss = {};
  // Mock-internal lookups read the raw object, so they are not billed as Apps Script calls by the cost model.
  const findSheet = n => state.sheets.find(s => s.__raw.getName() === n) || null;
  ss.getSheetByName = n => findSheet(n);
  ss.insertSheet = (n, i) => {
    if (findSheet(n)) throw new Error('Sheet exists: ' + n);
    const s = sheetObj(n);
    if (i === undefined) state.sheets.push(s); else state.sheets.splice(i, 0, s);
    return s;
  };
  ss.setActiveSheet = s => { state.active = s.getName(); return s; };
  ss.moveActiveSheet = pos => {
    const i = state.sheets.findIndex(s => s.__raw.getName() === state.active);
    const [s] = state.sheets.splice(i, 1);
    state.sheets.splice(pos - 1, 0, s);
  };
  ss.deleteSheet = s => { state.sheets = state.sheets.filter(x => x !== s); };
  ss.getSheets = () => state.sheets.slice();
  ss.toast = (msg, title) => { state.toasts.push(`${title}: ${msg}`); };
  ss.getRangeByName = n => {
    const p = state.named[n];
    if (!p) return null;
    const s = findSheet(p.sheet);
    return s ? s.getRange(p.r, p.c, p.nr, p.nc) : null;
  };
  ss.setNamedRange = (n, range) => {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(n)) throw new Error('Bad named range ' + n);
    state.named[n] = Object.assign({}, range.__pos);
  };
  ss.removeNamedRange = n => { if (!state.named[n]) throw new Error('No named range ' + n); delete state.named[n]; };
  ss.getName = () => 'Test workbook';
  const ssProxy = strict('Spreadsheet', ss);
  state.sheets.push(sheetObj('Sheet1'));

  const text = () => {
    const st = {};
    const b = {};
    ['setBold', 'setItalic', 'setFontSize', 'setForegroundColor'].forEach(m => { b[m] = () => proxy; });
    b.build = () => ({ __style: true });
    const proxy = strict('TextStyleBuilder', b);
    return proxy;
  };
  const rich = () => {
    const v = {};
    const b = {};
    b.setText = t => { v.text = t; return proxy; };
    b.setTextStyle = (s, e, style) => {
      if (!(s >= 0 && e <= v.text.length && s <= e) || !style.__style) throw new Error(`Bad text style range ${s}-${e} of ${v.text.length}`);
      return proxy;
    };
    b.build = () => ({ text: v.text });
    const proxy = strict('RichTextValueBuilder', b);
    return proxy;
  };
  const validation = () => {
    const b = {};
    b.requireValueInList = (list) => {
      if (!Array.isArray(list) || !list.length) throw new Error('empty dropdown list');
      if (list.length > 500) throw new Error('dropdown list over 500 items');
      list.forEach(x => { if (typeof x !== 'string') throw new Error('dropdown values must be strings'); });
      return proxy;
    };
    b.setAllowInvalid = () => proxy;
    b.build = () => ({});
    const proxy = strict('DataValidationBuilder', b);
    return proxy;
  };
  const cfRule = () => {
    const b = {};
    ['setGradientMaxpoint', 'setGradientMinpoint', 'setBackground', 'setFontColor', 'whenTextStartsWith', 'whenTextEqualTo']
      .forEach(m => { b[m] = () => proxy; });
    b.whenFormulaSatisfied = f => { state.formulas.push({ sheet: '(conditional format)', cell: '', f }); return proxy; };
    b.setRanges = rs => { rs.forEach(r => { if (!r.__pos) throw new Error('setRanges needs Ranges'); }); return proxy; };
    b.build = () => ({});
    const proxy = strict('ConditionalFormatRuleBuilder', b);
    return proxy;
  };

  const Button = { YES: 'YES', NO: 'NO', OK: 'OK', CANCEL: 'CANCEL' };
  const ui = strict('Ui', {
    createMenu: title => {
      const items = [];
      const m = strict('Menu', {
        addItem: (label, fn) => { items.push([label, fn]); return m; },
        addSeparator: () => m,
        addToUi: () => { state.menus.push({ title, items }); },
      });
      return m;
    },
    alert: (a, b, c) => {
      if (c !== undefined) { state.alerts.push(`[confirm] ${a}: ${b}`); return state.confirmAnswer ? Button.YES : Button.NO; }
      state.alerts.push(String(a)); return Button.OK;
    },
    prompt: (title, msg) => {
      state.alerts.push(`[prompt] ${title}: ${msg}`);
      return strict('PromptResponse', { getResponseText: () => state.promptAnswer, getSelectedButton: () => Button.OK });
    },
    ButtonSet: { YES_NO: 'YES_NO', OK_CANCEL: 'OK_CANCEL' },
    Button,
  });

  const SpreadsheetApp = strict('SpreadsheetApp', {
    getActive: () => ssProxy,
    getActiveSpreadsheet: () => ssProxy,
    getUi: () => { if (state.noUi) throw new Error('Cannot call SpreadsheetApp.getUi() from this context.'); return ui; },
    newTextStyle: text,
    newRichTextValue: rich,
    newDataValidation: validation,
    newConditionalFormatRule: cfRule,
    WrapStrategy: { OVERFLOW: 'OVERFLOW', WRAP: 'WRAP', CLIP: 'CLIP' },
    BorderStyle: { SOLID: 'SOLID' },
    GroupControlTogglePosition: { BEFORE: 'BEFORE', AFTER: 'AFTER' },
  });

  const props = strict('Properties', {
    getProperty: k => (k in state.props ? state.props[k] : null),
    setProperty: (k, v) => { state.props[k] = String(v); return props; },
    deleteProperty: k => { delete state.props[k]; return props; },
  });
  const PropertiesService = strict('PropertiesService', { getDocumentProperties: () => props });

  const ScriptApp = strict('ScriptApp', {
    newTrigger: handler => strict('TriggerBuilder', {
      timeBased: () => {
        const t = { handler };
        const cb = strict('ClockTriggerBuilder', {
          after: ms => { t.after = ms; return cb; },
          onMonthDay: d => { t.monthDay = d; return cb; },
          atHour: h => { t.hour = h; return cb; },
          create: () => {
            const trig = strict('Trigger', { getHandlerFunction: () => handler });
            trig.__raw.spec = t;
            state.triggers.push(trig);
            return trig;
          },
        });
        return cb;
      },
    }),
    getProjectTriggers: () => state.triggers.slice(),
    deleteTrigger: t => { state.triggers = state.triggers.filter(x => x !== t); },
  });

  const UrlFetchApp = strict('UrlFetchApp', {
    fetch: (url, o) => {
      state.fetchLog.push(url);
      if (!state.fetchHandler) throw new Error('No network in tests: ' + url);
      const res = state.fetchHandler(url, o || {});
      return strict('HTTPResponse', { getResponseCode: () => res.code, getContentText: () => res.body });
    },
  });

  const pad = n => String(n).padStart(2, '0');
  const Utilities = strict('Utilities', {
    formatDate: (d, tz, fmt) => fmt.replace('yyyy', d.getFullYear()).replace('MM', pad(d.getMonth() + 1)).replace('dd', pad(d.getDate()))
      .replace('HH', pad(d.getHours())).replace('mm', pad(d.getMinutes())),
    sleep: ms => { state.clock += ms * (opts.sleepScale || 1); },
    parseCsv: text => String(text).split(/\r?\n/).filter(l => l.length).map(l => {
      const out = []; let cur = '', q = false;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
        else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
      }
      out.push(cur);
      return out;
    }),
  });
  const Session = strict('Session', { getScriptTimeZone: () => 'Europe/Berlin' });
  const Charts = strict('Charts', { ChartType: { PIE: 'PIE', BAR: 'BAR', COLUMN: 'COLUMN', SCATTER: 'SCATTER' } });

  // Date.now follows the fake clock so the Comtrade time budget can be tested.
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.UTC(2026, 8, 28, 10, 0, 0) + state.clock); }
    static now() { return RealDate.UTC(2026, 8, 28, 10, 0, 0) + state.clock; }
  }

  // Calibrated so the old one-run Quick start (Africa v3.2) passes 6 minutes, as it did in a real sheet.
  const scale = opts.costScale || 3;
  if (opts.cost) costHook = (kind, prop) => { state.clock += scale * costOf(kind, prop); };
  state.cellCost = opts.cost ? scale * 0.02 : 0; // extra ms per cell read or written in one call
  const globals = { SpreadsheetApp, PropertiesService, ScriptApp, UrlFetchApp, Utilities, Session, Charts, Date: FakeDate,
    console: { log: m => state.alerts.push('[log] ' + m) } };
  return { state, globals, sheet: n => ssProxy.getSheetByName(n), ss: ssProxy };
}

module.exports = { createEnv, calls, REAL, colLetter };
