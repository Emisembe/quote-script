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

/** A Harvests row (as the tab's columns). */
function harvestRow_(id, date, batch, units, output, saleUnit, grade, forSale, notes, opId) {
  return [id, date, batch['Batch ID'], batch['Member ID'], batch['Member Name'], batch['Product'], units, output,
    saleUnit, grade || '', forSale ? 'Yes' : 'No', notes || '', new Date(), opId];
}

/** Adds a harvest to the batch totals (the row itself is written by the caller). */
function addHarvestToBatch_(b, units, output, forSale) {
  b['Units Removed'] = num_(b['Units Removed']) + units;
  b['Output Harvested'] = round_(num_(b['Output Harvested']) + output, 2);
  if (forSale) b['Output For Sale'] = round_(num_(b['Output For Sale']) + output, 2);
  recalcBatch_(b);
}

function openAllocation_(a) { return a['Status'] === 'Proposed' || a['Status'] === 'Confirmed'; }
function sourceOf_(a) { return /^h/i.test(String(a['Source'] || '')) ? 'Harvested' : 'Live'; }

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
  var per = {};
  var get = function (id) { return per[id] = per[id] || { fresh: 0, usedFresh: 0, openH: 0, promised: 0 }; };
  harvests.forEach(function (h) {
    if (!yes_(h['For Sale']) || /^ORDER-/.test(String(h['Op ID']))) return;   // deliveries straight from the farm are sold already
    var d = toDate_(h['Harvest Date']);
    if (!from || (d && d.getTime() >= from.getTime())) get(String(h['Batch ID'])).fresh += num_(h['Output Qty']);
  });
  allocs.forEach(function (a) {
    var t = get(String(a['Batch ID']));
    if (sourceOf_(a) === 'Harvested') {
      if (openAllocation_(a)) t.openH += num_(a['Qty']);
      var c = toDate_(a['Created']);
      if ((openAllocation_(a) || a['Status'] === 'Delivered') && (!from || (c && c.getTime() >= from.getTime()))) t.usedFresh += num_(a['Qty']);
    } else if (openAllocation_(a)) t.promised += num_(a['Est. Units']);
  });
  var out = [];
  batches.forEach(function (b) {
    if (String(b['Product']).toUpperCase() !== prod.code || !active[String(b['Member ID']).toUpperCase()]) return;
    var id = String(b['Batch ID']), t = get(id);
    // Harvested produce in store (any batch status: a closed batch can still have produce in store)
    if (!skip[id + '|Harvested']) {
      var store = num_(b['Output For Sale']) - num_(b['Output Sold']) - t.openH;
      var avail = Math.floor(Math.max(0, Math.min(t.fresh - t.usedFresh, store)) + 1e-9);
      if (avail > 0) out.push({ b: b, source: 'Harvested', avail: avail, factor: 1, units: 0 });
    }
    // Live stock still on the farm
    if (prod.kind === 'Stock' && b['Status'] === 'Active' && !skip[id + '|Live']) {
      var ready = toDate_(b['Expected Ready']);
      if (ready && ready.getTime() > addDays_(due, windowDays).getTime()) return;
      var units = Math.max(0, num_(b['Current Qty']) - t.promised);
      var f = saleFactor_(prod, b);
      var live = Math.floor(units * f + 1e-9);
      if (live > 0) out.push({ b: b, source: 'Live', avail: live, factor: f, units: units });
    }
  });
  return out;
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
