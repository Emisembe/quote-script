/**
 * Cooperative Manager: configuration, tab layout and starter data.
 *
 * The Google Sheet is the database. Every tab below is created by
 * Cooperative > Set up / repair sheets. Columns are found by position, so
 * never reorder or delete columns; add your own columns only at the far right.
 */
var APP_VERSION = '1.0.0';

var TABS = {
  SETTINGS:    { name: 'Settings',       headers: ['Key', 'Value', 'Notes'] },
  MEMBERS:     { name: 'Members',        headers: ['ID', 'Full Name', 'Email', 'PIN', 'Status', 'Notes', 'Credentials Sent',
                                                    'Phone', 'Location', 'Latitude', 'Longitude', 'Products', 'Capacity per Cycle', 'Joined'] },
  DEVICES:     { name: 'Devices',        headers: ['Token Hash', 'Member ID', 'Device', 'Created', 'Last Seen', 'Expires', 'Status'] },
  PRODUCTS:    { name: 'Product Types',  headers: ['Code', 'Name', 'Unit', 'Sale Unit', 'Cycle Days', 'Target Weight (kg)', 'Organic', 'Active'] },
  FIELDS:      { name: 'Record Fields',  headers: ['Product Code', 'Field Key', 'Label', 'Type', 'Unit', 'Required', 'Options', 'Order'] },
  INPUTS:      { name: 'Input Catalog',  headers: ['Code', 'Name', 'Unit', 'Unit Price', 'Product Codes', 'Organic Approved', 'Active'] },
  BATCHES:     { name: 'Batches',        headers: ['Batch ID', 'Member ID', 'Member Name', 'Product', 'Start Date', 'Start Qty', 'Expected Ready',
                                                    'Status', 'Current Qty', 'Latest Avg Weight (kg)', 'Weight Date', 'Total Feed (kg)', 'Deaths',
                                                    'Harvested Qty', 'Notes', 'Created', 'Op ID'] },
  RECORDS:     { name: 'Daily Records',  headers: ['Received', 'Record Date', 'Batch ID', 'Member ID', 'Product', 'Field', 'Label', 'Value', 'Unit', 'Op ID'] },
  REQUESTS:    { name: 'Input Requests', headers: ['Request ID', 'Requested', 'Member ID', 'Member Name', 'Input Code', 'Input Name', 'Qty', 'Unit',
                                                    'Unit Price', 'Total', 'Batch ID', 'Status', 'Status Date', 'Notes', 'Op ID'] },
  HARVESTS:    { name: 'Harvests',       headers: ['Harvest ID', 'Harvest Date', 'Batch ID', 'Member ID', 'Member Name', 'Product', 'Qty',
                                                    'Total Weight (kg)', 'Grade', 'Notes', 'Received', 'Op ID'] },
  BUYERS:      { name: 'Buyers',         headers: ['Buyer ID', 'Name', 'Contact Person', 'Email', 'Phone', 'Address', 'Notes'] },
  ORDERS:      { name: 'Orders',         headers: ['Order ID', 'Order Date', 'Buyer ID', 'Buyer Name', 'Product', 'Quantity', 'Sale Unit',
                                                    'Price per Unit', 'Order Value', 'Delivery Date', 'Status', 'Allocated Qty', 'Notes', 'Invoice Link'] },
  ALLOCATIONS: { name: 'Allocations',    headers: ['Allocation ID', 'Order ID', 'Member ID', 'Member Name', 'Batch ID', 'Product', 'Qty', 'Sale Unit',
                                                    'Est. Heads', 'Price per Unit', 'Value', 'Status', 'Created', 'Delivery Date'] },
  LEDGER:      { name: 'Ledger',         headers: ['Date', 'Member ID', 'Member Name', 'Type', 'Reference', 'Amount', 'Notes'] },
  DASHBOARD:   { name: 'Dashboard',      headers: [] }
};

// Tab order in the spreadsheet (Dashboard first, technical tabs last).
var TAB_ORDER = ['DASHBOARD', 'MEMBERS', 'BATCHES', 'RECORDS', 'REQUESTS', 'HARVESTS', 'BUYERS', 'ORDERS',
                 'ALLOCATIONS', 'LEDGER', 'PRODUCTS', 'FIELDS', 'INPUTS', 'SETTINGS', 'DEVICES'];

// Columns that hold text and must never be turned into numbers or dates by Sheets.
var TEXT_COLUMNS = {
  MEMBERS: ['ID', 'PIN', 'Phone'],
  BATCHES: ['Batch ID', 'Member ID', 'Op ID'],
  RECORDS: ['Batch ID', 'Member ID', 'Op ID'],
  REQUESTS: ['Request ID', 'Member ID', 'Batch ID', 'Op ID'],
  HARVESTS: ['Harvest ID', 'Batch ID', 'Member ID', 'Op ID'],
  ORDERS: ['Order ID', 'Buyer ID'],
  ALLOCATIONS: ['Allocation ID', 'Order ID', 'Member ID', 'Batch ID'],
  LEDGER: ['Member ID', 'Reference'],
  BUYERS: ['Buyer ID', 'Phone']
};

// Statuses used across the system (data validation drop-downs use these).
var STATUS = {
  MEMBER:     ['Active', 'Suspended', 'Left'],
  BATCH:      ['Active', 'Harvested', 'Closed'],
  REQUEST:    ['Requested', 'Approved', 'Delivered', 'Rejected'],
  ORDER:      ['Open', 'Partly allocated', 'Allocated', 'Delivered', 'Paid', 'Cancelled'],
  ALLOCATION: ['Proposed', 'Confirmed', 'Declined', 'Delivered', 'Cancelled']
};

// Field keys the system adds up automatically into the Batches tab.
var SPECIAL_FIELDS = { DEATHS: 'deaths', FEED: 'feed_kg', WEIGHT: 'avg_weight_kg' };

var DEFAULT_SETTINGS = [
  ['Cooperative Name', 'Green Valley Farmers Cooperative', 'Shown in the app and on documents'],
  ['Currency', 'USD', 'Any currency code or symbol, e.g. KES, UGX, NGN, GHS, ZAR, EUR, GBP, USD, \u20ac'],
  ['Currency Decimals', '2', '2 for currencies with cents, 0 for currencies without (e.g. UGX, RWF)'],
  ['Commission %', '5', 'Share of each sale the cooperative keeps for running costs'],
  ['App URL', '', 'Address of the member app (your GitHub Pages link). Used in PIN emails.'],
  ['Login Days', '180', 'How many days a phone stays logged in before the PIN is needed again'],
  ['Ready Window Days', '7', 'A batch ready up to this many days after an order\'s delivery date can still get a share of it'],
  ['Contact Phone', '', 'Phone number members can call (shown in the app)'],
  ['Harvest Grades', 'A|B|C', 'Quality grades farmers can pick when harvesting, separated by |'],
  ['Documents Folder ID', '', 'Filled in automatically the first time a PDF is made']
];

var DEFAULT_PRODUCTS = [
  // Code, Name, Unit, Sale Unit, Cycle Days, Target Weight (kg), Organic, Active
  ['CHICKEN', 'Organic broiler chicken', 'birds', 'kg', 70, 2.2, 'Yes', 'Yes'],
  ['PIGS', 'Pigs (fattening)', 'pigs', 'head', 180, 110, 'No', 'Yes'],
  ['GOATS', 'Meat goats', 'goats', 'head', 240, 30, 'No', 'Yes'],
  ['CATTLE', 'Beef cattle', 'cattle', 'head', 540, 450, 'No', 'Yes']
];

var DEFAULT_FIELDS = (function () {
  var rows = [];
  var health = 'Good|Some sick|Many sick';
  [['CHICKEN', 'birds'], ['PIGS', 'pigs'], ['GOATS', 'goats'], ['CATTLE', 'cattle']].forEach(function (p) {
    rows.push([p[0], 'deaths', 'Deaths today', 'number', p[1], 'Yes', '', 1]);
    rows.push([p[0], 'feed_kg', 'Feed given', 'number', 'kg', 'Yes', '', 2]);
    rows.push([p[0], 'avg_weight_kg', 'Average weight (if weighed)', 'number', 'kg', 'No', '', 3]);
    rows.push([p[0], 'health', 'Health of the animals', 'select', '', 'Yes', health, 4]);
  });
  rows.push(['CHICKEN', 'water_l', 'Water given', 'number', 'litres', 'No', '', 5]);
  rows.push(['CHICKEN', 'vaccine', 'Vaccine given today', 'select', '', 'No', 'None|Newcastle|Gumboro|Marek', 6]);
  rows.push(['PIGS', 'piglets_born', 'Piglets born today', 'number', 'piglets', 'No', '', 5]);
  rows.push(['GOATS', 'grazing_hours', 'Hours grazing', 'number', 'hours', 'No', '', 5]);
  rows.push(['CATTLE', 'grazing_hours', 'Hours grazing', 'number', 'hours', 'No', '', 5]);
  rows.push(['CATTLE', 'vet_visit', 'Vet visit today', 'select', '', 'No', 'No|Yes', 6]);
  return rows;
})();

var DEFAULT_INPUTS = [
  // Code, Name, Unit, Unit Price, Product Codes, Organic Approved, Active
  ['CHICKS', 'Day-old organic chicks', 'chicks', 1.2, 'CHICKEN', 'Yes', 'Yes'],
  ['FEED-START', 'Organic starter feed', 'kg', 0.85, 'CHICKEN', 'Yes', 'Yes'],
  ['FEED-GROW', 'Organic grower feed', 'kg', 0.75, 'CHICKEN', 'Yes', 'Yes'],
  ['VAC-NCD', 'Newcastle vaccine (100 doses)', 'vials', 6, 'CHICKEN', 'Yes', 'Yes'],
  ['PIGLET', 'Weaned piglet', 'piglets', 60, 'PIGS', 'No', 'Yes'],
  ['FEED-PIG', 'Pig grower feed', 'kg', 0.6, 'PIGS', 'No', 'Yes'],
  ['MINERAL', 'Mineral lick block', 'blocks', 4, 'GOATS,CATTLE', 'Yes', 'Yes'],
  ['DEWORM', 'Dewormer dose', 'doses', 2, 'PIGS,GOATS,CATTLE', 'No', 'Yes']
];
