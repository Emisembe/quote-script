// ===== LOAN RULES =====
// Pure calculations, no Sheet access. Every number comes from the settings
// object, so each cooperative can change its rules in the Settings tab.
// See docs/DATA-DESIGN.md section 10.

var OPEN_LOAN_STATUSES = ['Approved', 'Disbursed', 'Late'];
var BAD_LOAN_STATUSES = ['Late', 'Defaulted'];
// An accepted pledge is locked from acceptance until the loan is repaid.
var PLEDGE_LOCK_STATUSES = ['Awaiting Guarantors', 'Under Review', 'Approved', 'Disbursed', 'Late'];

function round2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }

// Whole months between two dates (a month counts once the same day is reached).
function monthsBetween_(from, to) {
  if (!from) return 0;
  var a = new Date(from), b = new Date(to);
  var m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m--;
  return Math.max(0, m);
}

// 10.1 Savings: verified Saving + Share - Withdrawal. Entrance fees do not count.
function savingsOf_(contributions) {
  var total = 0;
  (contributions || []).forEach(function (c) {
    if (c.status !== 'Verified') return;
    var amt = Number(c.amount) || 0;
    if (c.type === 'Saving' || c.type === 'Share') total += amt;
    else if (c.type === 'Withdrawal') total -= amt;
  });
  return round2_(total);
}

// 10.2 Free savings: savings minus what is locked for own open loans and for
// accepted pledges on other members' open loans. Never below 0.
// loans: the member's own loans. pledges: guarantees the member gave, each
// with loanStatus (status of the guaranteed loan).
function freeSavingsOf_(savings, loans, pledges) {
  var locked = 0;
  (loans || []).forEach(function (l) {
    if (OPEN_LOAN_STATUSES.indexOf(l.status) !== -1) locked += Number(l.selfCover) || 0;
  });
  (pledges || []).forEach(function (p) {
    if (p.status === 'Accepted' && PLEDGE_LOCK_STATUSES.indexOf(p.loanStatus) !== -1) locked += Number(p.amount) || 0;
  });
  return round2_(Math.max(0, savings - locked));
}

function owedOn_(loans) {
  var owed = 0;
  (loans || []).forEach(function (l) {
    if (OPEN_LOAN_STATUSES.indexOf(l.status) !== -1) owed += Number(l.balance) || 0;
  });
  return round2_(owed);
}

// 10.3 Loan limit: savings x multiplier - balance owed. Never below 0.
function loanLimitOf_(savings, loans, settings, goodRecord) {
  var mult = goodRecord ? Number(settings.LOAN_MULTIPLIER_GOOD) : Number(settings.LOAN_MULTIPLIER);
  return round2_(Math.max(0, savings * mult - owedOn_(loans)));
}

// 10.7 Equal monthly instalment on the reducing balance.
function instalmentOf_(amount, months, rate) {
  amount = Number(amount); months = Number(months); rate = Number(rate) || 0;
  if (!(amount > 0) || !(months > 0)) return 0;
  if (rate === 0) return round2_(amount / months);
  return round2_(amount * rate / (1 - Math.pow(1 + rate, -months)));
}

// Full schedule. The last instalment absorbs rounding so the balance ends at 0.
function scheduleOf_(amount, months, rate, firstDue) {
  var inst = instalmentOf_(amount, months, rate), bal = round2_(amount), rows = [];
  var due = firstDue ? new Date(firstDue) : null;
  for (var i = 1; i <= months; i++) {
    var interest = round2_(bal * (Number(rate) || 0));
    var principal = i === months ? bal : round2_(inst - interest);
    var pay = i === months ? round2_(principal + interest) : inst;
    bal = round2_(bal - principal);
    rows.push({ no: i, due: due ? new Date(due.getFullYear(), due.getMonth() + i - 1, due.getDate()) : null,
      payment: pay, interest: interest, principal: principal, balance: bal });
  }
  return rows;
}

// 10.4 rules 1 to 3: reasons this member cannot borrow at all, whatever the amount.
function memberBlockers_(m, settings, today) {
  var reasons = [], monthsIn = monthsBetween_(m.joinedDate, today || new Date());
  var minMonths = Number(settings.MIN_MEMBERSHIP_MONTHS) || 0;
  if (m.status !== 'Active') reasons.push('Your membership is not active.');
  if (monthsIn < minMonths) reasons.push('You need ' + minMonths + ' months of membership. You have ' + monthsIn + '.');
  if ((m.loans || []).some(function (l) { return BAD_LOAN_STATUSES.indexOf(l.status) !== -1; }))
    reasons.push('You have a loan that is late or in default.');
  return reasons;
}

// 10.4 and 10.5: can this member borrow this amount over these months?
// m: { status, joinedDate, monthlyIncome, contributions, loans, pledges, goodRecord }
// Returns every reason that fails, plus the security split.
function checkLoan_(m, amount, months, settings, today) {
  amount = round2_(amount); months = Math.floor(Number(months) || 0);
  today = today || new Date();
  var savings = savingsOf_(m.contributions);
  var free = freeSavingsOf_(savings, m.loans, m.pledges);
  var limit = loanLimitOf_(savings, m.loans, settings, m.goodRecord);
  var rate = Number(settings.MONTHLY_INTEREST_RATE) || 0;
  var inst = instalmentOf_(amount, months, rate);
  var monthsIn = monthsBetween_(m.joinedDate, today);
  var maxMonths = Number(settings.MAX_LOAN_MONTHS) || 0;
  var ratio = Number(settings.MAX_INSTALLMENT_INCOME_RATIO) || 0;
  var income = Number(m.monthlyIncome) || 0;

  var reasons = memberBlockers_(m, settings, today);
  if (!(amount > 0)) reasons.push('Enter an amount above 0.');
  else if (amount > limit) reasons.push('The amount is above your loan limit of ' + limit.toFixed(2) + '.');
  if (!(months > 0)) reasons.push('Enter the number of months.');
  else if (maxMonths && months > maxMonths) reasons.push('The longest repayment period is ' + maxMonths + ' months.');
  if (ratio && inst > 0 && inst > round2_(ratio * income))
    reasons.push('The monthly instalment of ' + inst.toFixed(2) + ' is more than ' + Math.round(ratio * 100) +
      '% of your monthly income.');

  var selfCover = round2_(Math.min(free, Math.max(0, amount)));
  return {
    ok: reasons.length === 0, reasons: reasons,
    savings: savings, freeSavings: free, limit: limit, monthsIn: monthsIn,
    amount: amount, months: months, rate: rate, instalment: inst,
    totalRepayable: months > 0 ? round2_(scheduleOf_(amount, months, rate).reduce(function (s, r) { return s + r.payment; }, 0)) : 0,
    selfCover: selfCover, guaranteeRequired: round2_(Math.max(0, amount - selfCover)),
    maxGuarantors: Number(settings.MAX_GUARANTORS) || 0
  };
}

// 10.5: can this guarantor pledge this amount? guarantor has the same shape as m.
function checkPledge_(guarantor, borrowerId, amount) {
  var reasons = [];
  var free = freeSavingsOf_(savingsOf_(guarantor.contributions), guarantor.loans, guarantor.pledges);
  if (guarantor.status !== 'Active') reasons.push('The guarantor is not an active member.');
  if (guarantor.id && borrowerId && guarantor.id === borrowerId) reasons.push('A member cannot guarantee their own loan.');
  if (!(amount > 0)) reasons.push('Enter an amount above 0.');
  else if (amount > free) reasons.push('The pledge is more than the free savings of ' + free.toFixed(2) + '.');
  return { ok: reasons.length === 0, reasons: reasons, freeSavings: free };
}

// ===== EXCHANGE RATES =====
// The cooperative keeps its books in one home currency (Settings: CURRENCY).
// rates: rows of the ExchangeRates tab as { currency, rate, from }, where
// 1 unit of `currency` = `rate` units of the home currency, valid from `from`.
// Rows are never overwritten: a new rate is a new row, so history is kept.

// The rate row in force for a currency at a moment, or null.
function rateRowOn_(rates, currency, when) {
  currency = String(currency || '').trim().toUpperCase();
  var t = new Date(when || new Date()).getTime(), best = null, bestT = -Infinity;
  (rates || []).forEach(function (r) {
    if (String(r.currency).toUpperCase() !== currency || !(Number(r.rate) > 0)) return;
    var f = new Date(r.from).getTime();
    if (f <= t && f >= bestT) { best = r; bestT = f; }   // the latest row wins on the same date
  });
  return best;
}

function rateOn_(rates, currency, when, home) {
  currency = String(currency || '').trim().toUpperCase(); home = String(home || '').trim().toUpperCase();
  if (!currency || currency === home) return 1;
  var row = rateRowOn_(rates, currency, when);
  return row ? Number(row.rate) : null;
}

// A payment in another currency, converted to the home currency at the rate of
// its payment date. The rate used is returned so it can be locked on the record.
function toHome_(amount, currency, rates, when, home) {
  var r = rateOn_(rates, currency, when, home);
  if (r === null) throw new Error('There is no exchange rate for ' + String(currency).toUpperCase() +
    ' on this date. A manager must set one first.');
  return { amount: round2_(Number(amount) * r), rate: r };
}

// A home-currency amount shown in another currency (for display only).
function fromHome_(amount, currency, rates, when, home) {
  var r = rateOn_(rates, currency, when, home);
  return r ? round2_(Number(amount) / r) : null;
}

// The rate in force now for each currency, sorted by code.
function currentRates_(rates, home, when) {
  var seen = {};
  (rates || []).forEach(function (r) { seen[String(r.currency).toUpperCase()] = true; });
  return Object.keys(seen).sort().map(function (c) {
    var row = rateRowOn_(rates, c, when);
    return row ? { currency: c, rate: Number(row.rate), from: row.from } : null;
  }).filter(function (x) { return x && x.currency !== String(home || '').toUpperCase(); });
}
