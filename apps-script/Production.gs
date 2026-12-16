/**
 * Cooperative Manager: what any product looks like, and what is available to sell.
 *
 * Shared by the phone API and the office menu. Works the same for animals,
 * crops, mushrooms, eggs or milk: the Product Types tab decides the words and
 * the numbers, the code only knows two kinds (see Config.gs):
 *   Stock  - harvesting takes units out of the batch (a pig, a cabbage).
 *   Yield  - units stay and produce output (a mushroom bag, a laying hen).
 *
 * Two places produce can be sold from:
 *   Harvested - produce already picked and put in the cooperative store
 *               (Harvests rows with For Sale = Yes, not older than Shelf Life Days).
 *   Live      - Stock still on the farm that is ready in time (animals, crops in the field).
 *   Expected  - what Yield batches (eggs, milk, mushrooms) are expected to produce before the
 *               delivery date, from their recent picking rate; only Settings > Forecast Share %
 *               of it is promised, and it is used after the store and the farms.
 */

function kindOf_(v) { return /^y/i.test(String(v || '').trim()) ? 'Yield' : 'Stock'; }

/** One Product Types row as the code uses it. */
function productView_(p, fields) {
  var code = String(p['Code']).trim().toUpperCase();
  var unit = String(p['Unit'] || 'units').trim();
  var per = num_(p['Sale Units per Unit']);
  return {
    code: code, name: String(p['Name'] || code), kind: kindOf_(p['Kind']), unit: unit,
    saleUnit: String(p['Sale Unit'] || unit).trim(), perUnit: per > 0 ? per : 1,
    cycleDays: num_(p['Cycle Days']), shelfLife: num_(p['Shelf Life Days']),
    lossLabel: String(p['Loss Label'] || '').trim() || tr_('default_loss_label'),
    grades: String(p['Grades'] || '').split('|').map(function (g) { return g.trim(); }).filter(String),
    organic: yes_(p['Organic']),
    fields: (fields || []).filter(function (f) { return String(f['Product Code']).trim().toUpperCase() === code; })
      .sort(function (a, b) { return num_(a['Order']) - num_(b['Order']); })
      .map(function (f) {
        return {
          key: String(f['Field Key']).trim(), label: String(f['Label']), type: String(f['Type'] || 'number').trim().toLowerCase(),
          unit: String(f['Unit'] || ''), required: yes_(f['Required']),
          options: String(f['Options'] || '').split('|').map(function (s) { return s.trim(); }).filter(String)
        };
      })
  };
}

function findProduct_(products, code) {
  code = String(code || '').trim().toUpperCase();
  return products.filter(function (p) { return p.code === code; })[0] || null;
}

/** Sale units one unit gives when sold live: the latest weight counts for kg sales of animals. */
function saleFactor_(prod, batch) {
  if (prod.kind === 'Stock' && isKgUnit_(prod.saleUnit)) {
    return Math.max(num_(batch && batch['Latest Avg Weight (kg)']), prod.perUnit) || 1;
  }
  return prod.perUnit || 1;
}

function isLossField_(key) { return SPECIAL_FIELDS.LOSS.indexOf(String(key)) !== -1; }

/** Units left = start - losses - units taken out. */
function recalcBatch_(b) {
  b['Current Qty'] = Math.max(0, num_(b['Start Qty']) - num_(b['Losses']) - num_(b['Units Removed']));
}

/** A Harvests row (as the tab's columns). extra: {location, photo, by}. */
function harvestRow_(id, date, batch, units, output, saleUnit, grade, forSale, notes, opId, extra) {
  extra = extra || {};
  return [id, date, batch['Batch ID'], batch['Member ID'], batch['Member Name'], batch['Product'], units, output,
    saleUnit, grade || '', forSale ? 'Yes' : 'No', notes || '', new Date(), opId,
    extra.location || '', extra.photo || '', extra.by || ''];
}

/** Adds a harvest to the batch totals (the row itself is written by the caller). */
function addHarvestToBatch_(b, units, output, forSale) {
  b['Units Removed'] = num_(b['Units Removed']) + units;
  b['Output Harvested'] = round_(num_(b['Output Harvested']) + output, 2);
  if (forSale) b['Output For Sale'] = round_(num_(b['Output For Sale']) + output, 2);
  recalcBatch_(b);
}

function openAllocation_(a) { return a['Status'] === 'Proposed' || a['Status'] === 'Confirmed'; }
function sourceOf_(a) {
  var s = String(a['Source'] || '');
  return /^h/i.test(s) ? 'Harvested' : /^e/i.test(s) ? 'Expected' : 'Live';
}

/**
 * What each batch of a product can still supply to an order due on `due`.
 * Returns [{b, source, avail, factor, units}] with avail in sale units.
 * `skip` is a map 'batchId|source' -> true (farmer already declined this order).
 */
function supplyFor_(prod, due, opts) {
  opts = opts || {};
  var batches = opts.batches || readTable_(TABS.BATCHES);
  var harvests = opts.harvests || readTable_(TABS.HARVESTS);
  var allocs = opts.allocs || readTable_(TABS.ALLOCATIONS);
  var skip = opts.skip || {};
  var active = {};
  getMembers_().forEach(function (m) { if (m.status === 'Active') active[m.id.toUpperCase()] = true; });
  var today = today_();
  var from = prod.shelfLife > 0 ? addDays_(today, -prod.shelfLife) : null;
  var windowDays = num_(getSetting_('Ready Window Days', 7));
  var share = Math.max(0, Math.min(100, num_(getSetting_('Forecast Share %', 70)))) / 100;
  var RATE_DAYS = 14;
  var rateFrom = addDays_(today, -RATE_DAYS);
  var per = {};
  var get = function (id) {
    return per[id] = per[id] || { fresh: 0, usedFresh: 0, openH: 0, promised: 0, recent: 0, openE: 0, firstE: null, list: [] };
  };
  harvests.forEach(function (h) {
    if (!yes_(h['For Sale']) || /^ORDER-/.test(String(h['Op ID']))) return;   // deliveries straight from the farm are sold already
    var d = toDate_(h['Harvest Date']), t = get(String(h['Batch ID'])), q = num_(h['Output Qty']);
    if (!from || (d && d.getTime() >= from.getTime())) t.fresh += q;
    if (d && d.getTime() >= rateFrom.getTime()) t.recent += q;
    t.list.push({ d: d, q: q });
  });
  allocs.forEach(function (a) {
    var t = get(String(a['Batch ID'])), src = sourceOf_(a), c = toDate_(a['Created']);
    if (src === 'Live') { if (openAllocation_(a)) t.promised += num_(a['Est. Units']); return; }
    if (src === 'Harvested' && openAllocation_(a)) t.openH += num_(a['Qty']);
    if (src === 'Expected' && openAllocation_(a)) {
      t.openE += num_(a['Qty']);
      if (c && (!t.firstE || c.getTime() < t.firstE.getTime())) t.firstE = c;
    }
    var counts = src === 'Harvested' ? (openAllocation_(a) || a['Status'] === 'Delivered') : a['Status'] === 'Delivered';
    if (counts && (!from || (c && c.getTime() >= from.getTime()))) t.usedFresh += num_(a['Qty']);
  });
  var out = [];
  batches.forEach(function (b) {
    if (String(b['Product']).toUpperCase() !== prod.code || !active[String(b['Member ID']).toUpperCase()] || b['Archived']) return;
    var id = String(b['Batch ID']), t = get(id);
    // Produce picked since an open "expected" share was promised is kept for that share.
    var since = 0;
    if (t.openE > 0 && t.firstE) {
      var f0 = new Date(t.firstE.getFullYear(), t.firstE.getMonth(), t.firstE.getDate());
      t.list.forEach(function (x) { if (x.d && x.d.getTime() >= f0.getTime()) since += x.q; });
    }
    var reserved = Math.min(t.openE, since);
    // 1. Harvested produce in store (any batch status: a closed batch can still have produce in store)
    if (!skip[id + '|Harvested']) {
      var store = num_(b['Output For Sale']) - num_(b['Output Sold']) - t.openH - reserved;
      var avail = Math.floor(Math.max(0, Math.min(t.fresh - t.usedFresh - reserved, store)) + 1e-9);
      if (avail > 0) out.push({ b: b, source: 'Harvested', avail: avail, factor: 1, units: 0 });
    }
    if (b['Status'] !== 'Active') return;
    // 2. Live stock still on the farm
    if (prod.kind === 'Stock' && !skip[id + '|Live']) {
      var ready = toDate_(b['Expected Ready']);
      if (!ready || ready.getTime() <= addDays_(due, windowDays).getTime()) {
        var units = Math.max(0, num_(b['Current Qty']) - t.promised);
        var fct = saleFactor_(prod, b);
        var live = Math.floor(units * fct + 1e-9);
        if (live > 0) out.push({ b: b, source: 'Live', avail: live, factor: fct, units: units });
      }
    }
    // 3. Expected production of Yield batches before the delivery date
    if (prod.kind === 'Yield' && share > 0 && !skip[id + '|Expected']) {
      var exp = expectedOutput_(prod, b, t.recent, due, today) * share;
      var free = Math.floor(exp - (t.openE - reserved) + 1e-9);
      if (free > 0) out.push({ b: b, source: 'Expected', avail: free, factor: 1, units: 0 });
    }
  });
  return out;
}

/**
 * Sale units a Yield batch is expected to produce from today until `due` (only the days whose
 * produce is still fresh on the delivery date count). Rate = what was picked for sale in the
 * last 14 days; with no picking yet, Sale Units per Unit x units / Cycle Days.
 */
function expectedOutput_(prod, b, recent, due, today) {
  var DAY = 86400000;
  var start = toDate_(b['Start Date']) || today;
  var observed = Math.max(1, Math.min(14, Math.round((today.getTime() - start.getTime()) / DAY)));
  var rate = recent > 0 ? recent / observed : (prod.cycleDays > 0 ? prod.perUnit * num_(b['Current Qty']) / prod.cycleDays : 0);
  var end = due;
  var life = toDate_(b['Expected Ready']);
  if (life && life.getTime() < end.getTime()) end = life;              // the batch stops producing before the delivery date
  var days = Math.max(0, Math.round((end.getTime() - today.getTime()) / DAY));
  if (prod.shelfLife > 0) days = Math.min(days, prod.shelfLife);
  return rate * days;
}

/** Shares `need` among candidates in proportion to what each has; whole sale units. */
function shareOut_(cands, need) {
  var total = cands.reduce(function (s, c) { return s + c.avail; }, 0);
  if (!total || need <= 0) return 0;
  var target = Math.min(need, total);
  cands.forEach(function (c) { c.give = Math.min(c.avail, Math.floor(target * c.avail / total)); });
  var left = target - cands.reduce(function (s, c) { return s + c.give; }, 0);
  cands.sort(function (a, b) { return (b.avail - b.give) - (a.avail - a.give); });
  for (var i = 0; left > 0 && i < cands.length * 2; i++) {
    var c = cands[i % cands.length];
    if (c.give < c.avail) { c.give++; left--; }
  }
  return target;
}
