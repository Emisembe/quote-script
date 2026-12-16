/**
 * Cooperative Manager: configuration, tab layout and starter data.
 *
 * The Google Sheet is the database. Every tab below is created by
 * Cooperative > Set up / repair sheets. Columns are found by position, so
 * never reorder or delete columns; add your own columns only at the far right.
 *
 * Works for any cooperative product. Each product has a Kind:
 *   Stock  - the units ARE what is sold (broilers, pigs, goats, cattle, cabbages, maize):
 *            harvesting takes units out of the batch.
 *   Yield  - the units stay and PRODUCE what is sold (mushroom bags, laying hens,
 *            dairy cows, beehives, tomato plants): harvests add output, units stay.
 */
var APP_VERSION = '3.0.0';

var TABS = {
  SETTINGS:    { name: 'Settings',       headers: ['Key', 'Value', 'Notes'] },
  MEMBERS:     { name: 'Members',        headers: ['ID', 'Full Name', 'Email', 'PIN', 'Status', 'Notes', 'Credentials Sent',
                                                    'Phone', 'Location', 'Latitude', 'Longitude', 'Products', 'Capacity per Cycle', 'Joined',
                                                    'Role', 'Officer ID', 'Language', 'Payment Method', 'Payment Account'] },
  DEVICES:     { name: 'Devices',        headers: ['Token Hash', 'Member ID', 'Device', 'Created', 'Last Seen', 'Expires', 'Status'] },
  PRODUCTS:    { name: 'Product Types',  headers: ['Code', 'Name', 'Kind', 'Unit', 'Sale Unit', 'Sale Units per Unit', 'Cycle Days',
                                                    'Shelf Life Days', 'Loss Label', 'Grades', 'Organic', 'Active'] },
  FIELDS:      { name: 'Record Fields',  headers: ['Product Code', 'Field Key', 'Label', 'Type', 'Unit', 'Required', 'Options', 'Order'] },
  INPUTS:      { name: 'Input Catalog',  headers: ['Code', 'Name', 'Unit', 'Unit Price', 'Product Codes', 'Organic Approved', 'Active'] },
  BATCHES:     { name: 'Batches',        headers: ['Batch ID', 'Member ID', 'Member Name', 'Product', 'Start Date', 'Start Qty', 'Expected Ready',
                                                    'Status', 'Current Qty', 'Latest Avg Weight (kg)', 'Weight Date', 'Total Feed (kg)', 'Losses',
                                                    'Units Removed', 'Output Harvested', 'Output For Sale', 'Output Sold', 'Notes', 'Created', 'Op ID',
                                                    'Location', 'Recorded By', 'Archived'] },
  RECORDS:     { name: 'Daily Records',  headers: ['Received', 'Record Date', 'Batch ID', 'Member ID', 'Product', 'Field', 'Label', 'Value', 'Unit', 'Op ID',
                                                    'Recorded By'] },
  REQUESTS:    { name: 'Input Requests', headers: ['Request ID', 'Requested', 'Member ID', 'Member Name', 'Input Code', 'Input Name', 'Qty', 'Unit',
                                                    'Unit Price', 'Total', 'Batch ID', 'Status', 'Status Date', 'Notes', 'Op ID', 'Recorded By'] },
  HARVESTS:    { name: 'Harvests',       headers: ['Harvest ID', 'Harvest Date', 'Batch ID', 'Member ID', 'Member Name', 'Product', 'Units Removed',
                                                    'Output Qty', 'Sale Unit', 'Grade', 'For Sale', 'Notes', 'Received', 'Op ID',
                                                    'Location', 'Photo', 'Recorded By'] },
  BUYERS:      { name: 'Buyers',         headers: ['Buyer ID', 'Name', 'Contact Person', 'Email', 'Phone', 'Address', 'Notes', 'Payment Days', 'Language'] },
  ORDERS:      { name: 'Orders',         headers: ['Order ID', 'Order Date', 'Buyer ID', 'Buyer Name', 'Product', 'Quantity', 'Sale Unit',
                                                    'Price per Unit', 'Order Value', 'Delivery Date', 'Status', 'Allocated Qty', 'Notes', 'Invoice Link',
                                                    'Amount Paid', 'Balance Due', 'Payment Due'] },
  ALLOCATIONS: { name: 'Allocations',    headers: ['Allocation ID', 'Order ID', 'Member ID', 'Member Name', 'Batch ID', 'Product', 'Source', 'Qty',
                                                    'Sale Unit', 'Est. Units', 'Price per Unit', 'Value', 'Status', 'Created', 'Delivery Date'] },
  LEDGER:      { name: 'Ledger',         headers: ['Date', 'Member ID', 'Member Name', 'Type', 'Reference', 'Amount', 'Notes', 'Method', 'Payment Ref', 'Recorded By'] },
  PAYMENTS:    { name: 'Buyer Payments', headers: ['Payment ID', 'Date', 'Order ID', 'Buyer ID', 'Buyer Name', 'Amount', 'Method', 'Reference', 'Notes', 'Recorded By'] },
  PAYLIST:     { name: 'Payout List',    headers: ['Member ID', 'Member Name', 'Balance', 'Payment Method', 'Payment Account', 'Pay Now', 'Payment Ref', 'Status'] },
  STAFF:       { name: 'Office Staff',   headers: ['Email', 'Name', 'Can Do', 'Active', 'Notes'] },
  TEXTS:       { name: 'Texts',          headers: ['Key', 'Used In', 'English', 'Kiswahili', 'Français'] },
  DASHBOARD:   { name: 'Dashboard',      headers: [] }
};

// Tab order in the spreadsheet (Dashboard first, technical tabs last).
var TAB_ORDER = ['DASHBOARD', 'MEMBERS', 'BATCHES', 'RECORDS', 'REQUESTS', 'HARVESTS', 'BUYERS', 'ORDERS',
                 'ALLOCATIONS', 'PAYMENTS', 'LEDGER', 'PAYLIST', 'PRODUCTS', 'FIELDS', 'INPUTS', 'SETTINGS', 'TEXTS', 'STAFF', 'DEVICES'];

// Built-in text languages: a column in the Texts tab each. Add your own language as a new column at the far right
// of the Texts tab and write its header in Settings > Language (or in a member's or buyer's Language column).
var BUILT_IN_LANGUAGES = ['English', 'Kiswahili', 'Français'];

// Columns that hold text and must never be turned into numbers or dates by Sheets.
var TEXT_COLUMNS = {
  MEMBERS: ['ID', 'PIN', 'Phone', 'Officer ID', 'Payment Account'],
  BATCHES: ['Batch ID', 'Member ID', 'Op ID'],
  RECORDS: ['Batch ID', 'Member ID', 'Op ID'],
  REQUESTS: ['Request ID', 'Member ID', 'Batch ID', 'Op ID'],
  HARVESTS: ['Harvest ID', 'Batch ID', 'Member ID', 'Op ID'],
  ORDERS: ['Order ID', 'Buyer ID'],
  ALLOCATIONS: ['Allocation ID', 'Order ID', 'Member ID', 'Batch ID'],
  LEDGER: ['Member ID', 'Reference', 'Payment Ref'],
  PAYMENTS: ['Payment ID', 'Order ID', 'Buyer ID', 'Reference'],
  PAYLIST: ['Member ID', 'Payment Account', 'Payment Ref'],
  BUYERS: ['Buyer ID', 'Phone'],
  PRODUCTS: ['Code', 'Grades'],
  TEXTS: ['Key']
};

// Statuses used across the system (data validation drop-downs use these).
var STATUS = {
  MEMBER:     ['Active', 'Suspended', 'Left'],
  BATCH:      ['Active', 'Harvested', 'Closed'],
  REQUEST:    ['Requested', 'Approved', 'Delivered', 'Rejected'],
  ORDER:      ['Open', 'Partly allocated', 'Allocated', 'Delivered', 'Part paid', 'Paid', 'Cancelled'],
  ALLOCATION: ['Proposed', 'Confirmed', 'Declined', 'Delivered', 'Cancelled']
};
var KINDS = ['Stock', 'Yield'];
var ROLES = ['Member', 'Officer'];
// What a person in the Office Staff tab may do (column "Can Do", several separated by commas). Empty tab = everyone may do everything.
var STAFF_AREAS = ['all', 'setup', 'members', 'requests', 'orders', 'payments', 'money', 'reports', 'demo'];

// Field keys the system adds up automatically into the Batches tab (labels are free to change).
var SPECIAL_FIELDS = {
  LOSS: ['loss', 'deaths'],   // units lost (dead animals, failed plants, spoiled bags): Current Qty goes down
  FEED: 'feed_kg',            // totalled into "Total Feed (kg)"
  WEIGHT: 'avg_weight_kg',    // latest value kept; used to plan kg sales of Stock products
  OUTPUT: 'output'            // produce collected today (eggs, milk, mushrooms): becomes a harvest for sale
};

var DEFAULT_SETTINGS = [
  ['Cooperative Name', 'Green Valley Farmers Cooperative', 'Shown in the app and on documents'],
  ['Currency', 'USD', 'Any currency code or symbol, e.g. KES, UGX, NGN, GHS, ZAR, EUR, GBP, USD, €'],
  ['Currency Decimals', '2', '2 for currencies with cents, 0 for currencies without (e.g. UGX, RWF)'],
  ['Commission %', '5', 'Share of each sale the cooperative keeps for running costs'],
  ['App URL', '', 'Address of the member app (your GitHub Pages link). Used in PIN emails.'],
  ['Login Days', '180', 'How many days a phone stays logged in before the PIN is needed again'],
  ['Ready Window Days', '7', 'A Stock batch ready up to this many days after an order\'s delivery date can still get a share of it'],
  ['Contact Phone', '', 'Phone number members can call (shown in the app)'],
  ['Documents Folder ID', '', 'Filled in automatically the first time a PDF is made'],
  ['Language', 'English', 'Language of the app, menu, PDFs and emails: English, Kiswahili, Français, or the header of a column you add to the Texts tab. Members and buyers can have their own in their Language column.'],
  ['Payment Methods', 'Cash|Bank transfer|M-Pesa|MTN MoMo|Airtel Money|Cheque', 'Ways money is paid, separated by |. Change freely.'],
  ['Default Payment Days', '14', 'Days a buyer has to pay after delivery when the buyer has no Payment Days of their own (0 = pay on delivery)'],
  ['Forecast Share %', '70', 'Share of the expected production of Yield products (eggs, milk, mushrooms) that may be promised to buyers before it is harvested. 0 = only sell what is harvested.'],
  ['Capture GPS', 'Yes', 'Yes: phones add their location to new batches, daily records and harvests (if the member allows it)'],
  ['Photos', 'Yes', 'Yes: members can add one photo to a daily record or harvest (saved in Google Drive)'],
  ['Archive After Days', '365', 'Records of closed batches older than this can be moved to an archive file (Reports > Archive old records)']
];

/*
 * Product Types columns:
 *   Kind                Stock or Yield (see top of file)
 *   Unit                what a batch is counted in: birds, pigs, plants, bags, hens, cows, hives
 *   Sale Unit           what buyers order: any word, e.g. kg, head, tray, litre, crate, bunch, bag
 *   Sale Units per Unit Stock: sale units each unit gives when sold (2.2 kg per bird, 1 head per pig,
 *                       0.9 heads per cabbage plant). Yield: sale units each unit gives over the whole
 *                       cycle (1.5 kg per mushroom bag); used for forecasts only.
 *   Cycle Days          start to ready (Stock) or productive life (Yield); empty = no end date
 *   Shelf Life Days     harvested produce older than this is no longer offered to buyers; empty = keeps
 *   Loss Label          the word for losses on the phone: Deaths, Plants lost, Bags spoiled
 *   Grades              quality grades for harvests, separated by |; empty = no grade question
 */
var DEFAULT_PRODUCTS = [
  // Code, Name, Kind, Unit, Sale Unit, Sale Units per Unit, Cycle Days, Shelf Life Days, Loss Label, Grades, Organic, Active
  ['CHICKEN', 'Organic broiler chicken', 'Stock', 'birds', 'kg', 2.2, 70, '', 'Deaths', 'A|B', 'Yes', 'Yes'],
  ['PIGS', 'Pigs (fattening)', 'Stock', 'pigs', 'head', 1, 180, '', 'Deaths', '', 'No', 'Yes'],
  ['GOATS', 'Meat goats', 'Stock', 'goats', 'head', 1, 240, '', 'Deaths', '', 'No', 'Yes'],
  ['CATTLE', 'Beef cattle', 'Stock', 'cattle', 'head', 1, 540, '', 'Deaths', '', 'No', 'Yes'],
  ['CABBAGE', 'Cabbages', 'Stock', 'plants', 'head', 0.9, 90, 14, 'Plants lost', 'Grade 1|Grade 2', 'No', 'Yes'],
  ['MUSHROOM', 'Oyster mushrooms', 'Yield', 'bags', 'kg', 1.5, 90, 4, 'Bags spoiled', 'Premium|Standard', 'No', 'Yes'],
  ['EGGS', 'Eggs (laying hens)', 'Yield', 'hens', 'tray', 9, 365, 21, 'Deaths', 'Large|Medium|Small', 'No', 'Yes']
];

var DEFAULT_FIELDS = (function () {
  var rows = [];
  var health = 'Good|Some sick|Many sick';
  [['CHICKEN', 'birds'], ['PIGS', 'pigs'], ['GOATS', 'goats'], ['CATTLE', 'cattle']].forEach(function (p) {
    rows.push([p[0], 'loss', 'Deaths today', 'number', p[1], 'Yes', '', 1]);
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
  // Crops
  rows.push(['CABBAGE', 'loss', 'Plants lost today', 'number', 'plants', 'No', '', 1]);
  rows.push(['CABBAGE', 'activity', 'Work done today', 'select', '', 'Yes', 'Watering|Weeding|Fertiliser|Spraying|None', 2]);
  rows.push(['CABBAGE', 'pests', 'Pests or disease seen', 'select', '', 'Yes', 'None|Few|Many', 3]);
  rows.push(['CABBAGE', 'rain_mm', 'Rain', 'number', 'mm', 'No', '', 4]);
  // Mushrooms
  rows.push(['MUSHROOM', 'output', 'Mushrooms picked today', 'number', 'kg', 'No', '', 1]);
  rows.push(['MUSHROOM', 'loss', 'Bags spoiled today', 'number', 'bags', 'No', '', 2]);
  rows.push(['MUSHROOM', 'humidity_pct', 'Humidity in the room', 'number', '%', 'No', '', 3]);
  rows.push(['MUSHROOM', 'temp_c', 'Temperature', 'number', '°C', 'No', '', 4]);
  // Eggs
  rows.push(['EGGS', 'output', 'Trays collected today', 'number', 'trays', 'Yes', '', 1]);
  rows.push(['EGGS', 'loss', 'Deaths today', 'number', 'hens', 'Yes', '', 2]);
  rows.push(['EGGS', 'feed_kg', 'Feed given', 'number', 'kg', 'Yes', '', 3]);
  rows.push(['EGGS', 'broken', 'Broken eggs', 'number', 'eggs', 'No', '', 4]);
  return rows;
})();

var DEFAULT_INPUTS = [
  // Code, Name, Unit, Unit Price, Product Codes, Organic Approved, Active
  ['CHICKS', 'Day-old organic chicks', 'chicks', 1.2, 'CHICKEN', 'Yes', 'Yes'],
  ['FEED-START', 'Organic starter feed', 'kg', 0.85, 'CHICKEN', 'Yes', 'Yes'],
  ['FEED-GROW', 'Organic grower feed', 'kg', 0.75, 'CHICKEN', 'Yes', 'Yes'],
  ['VAC-NCD', 'Newcastle vaccine (100 doses)', 'vials', 6, 'CHICKEN,EGGS', 'Yes', 'Yes'],
  ['ANTIBIO', 'Antibiotic treatment (vet only)', 'doses', 3, 'CHICKEN,PIGS,GOATS,CATTLE,EGGS', 'No', 'Yes'],
  ['PIGLET', 'Weaned piglet', 'piglets', 60, 'PIGS', 'No', 'Yes'],
  ['FEED-PIG', 'Pig grower feed', 'kg', 0.6, 'PIGS', 'No', 'Yes'],
  ['MINERAL', 'Mineral lick block', 'blocks', 4, 'GOATS,CATTLE', 'Yes', 'Yes'],
  ['DEWORM', 'Dewormer dose', 'doses', 2, 'PIGS,GOATS,CATTLE', 'No', 'Yes'],
  ['SEEDLINGS', 'Cabbage seedlings', 'seedlings', 0.05, 'CABBAGE', 'No', 'Yes'],
  ['COMPOST', 'Compost', 'kg', 0.1, 'CABBAGE', 'Yes', 'Yes'],
  ['SPAWN', 'Mushroom spawn', 'kg', 4, 'MUSHROOM', 'No', 'Yes'],
  ['SUBSTRATE', 'Ready substrate bag', 'bags', 0.8, 'MUSHROOM', 'No', 'Yes'],
  ['LAYER-MASH', 'Layer mash', 'kg', 0.55, 'EGGS', 'No', 'Yes'],
  ['TRAYS', 'Egg trays (empty)', 'trays', 0.1, 'EGGS', 'No', 'Yes']
];
