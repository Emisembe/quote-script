// "Other delivery" in Code.gs: accepted with the buyer's own text, no fee, shipping left empty in the sheet, emails say
// "to be confirmed", no PayPal pay-now link, no payment reminder until the owner fills in Shipping; switched off with
// delivery_other: no (then the first real option is used, as before). Run: node tests/inbox-delivery-other.js apps-script/Code.gs
const fs=require('fs'),vm=require('vm');
const sheets={}, mails=[], triggers=[];
function mkSheet(name,rows){rows=rows||[];const sh={rows,getName:()=>sh.name,name,getLastRow:()=>rows.length,getLastColumn:()=>rows.reduce((m,r)=>Math.max(m,r.length),0),
  appendRow:r=>rows.push(r.slice()),setFrozenRows(){},clear(){rows.length=0},getMaxRows:()=>Math.max(rows.length,50),setColumnWidth(){},setName(n){delete sheets[sh.name];sh.name=n;sheets[n]=sh},
  getActiveRange:()=>({getRow:()=>sh.active||2}),
  getRange:(r,c,n,w)=>{n=n||1;w=w||1;const rg={
    getValues:()=>{const out=[];for(let i=0;i<n;i++){const row=rows[r-1+i]||[];out.push(Array.from({length:w},(_,j)=>row[c-1+j]===undefined?'':row[c-1+j]))}return out},
    getValue:()=>rg.getValues()[0][0],
    setValues:v=>{v.forEach((x,i)=>{rows[r-1+i]=rows[r-1+i]||[];x.forEach((y,j)=>rows[r-1+i][c-1+j]=y)});return rg},
    setValue:x=>rg.setValues([[x]]),setFontWeight(){return rg},setBackground(){return rg},setFontColor(){return rg},setDataValidation(){return rg},
    getRow:()=>r,getColumn:()=>c,getNumRows:()=>n,getSheet:()=>sh};return rg}};return sh;}
// an Orders tab from the previous version (20 columns, one order)
const OLD=['Order ID','Received','Status','Method','Payment','Name','Phone','Email','Street','Postcode','City','Country','Note','Items','Subtotal','Shipping','Total','Currency','Language','Page'];
sheets['Orders']=mkSheet('Orders',[OLD.slice(),['OLD-1','d','New','Website','','n','p','e','s','pc','c','Germany','','i',1,0,1,'EUR','en','']]);
const home=`<div class='shop-settings'>shop_name: Night Shop<br/>currency: EUR<br/>shipping: 4,90<br/>free_shipping_over: 50<br/>bank: Demo Bank IBAN DE00<br/>paypal: demoshop<br/>${process.env.OTHER_OFF ? 'delivery_other: no<br/>' : ''}</div>
<div class='shop-delivery'>DHL Parcel | 4,90 up to 2 kg; 6,99 up to 5 kg | 2–4 working days | /p/delivery.html#dhl | Germany<br/>Pickup in Berlin | 0 | By appointment | /p/delivery.html#pickup | Germany<br/>DHL International | 14,90 up to 5 kg | 4–7 working days | /p/delivery.html#dhl-international | Austria, Switzerland</div>
<div class='shop-contact'>call: +49 1 | x<br/>whatsapp: +49 170 5555 | Mon–Fri<br/>telegram: @demo_shop</div>`;
const prod=(t,attrs)=>({entry:{title:{$t:t},link:[{rel:'alternate',href:'https://x.blogspot.com/'+t+'.html'}],content:{$t:'<div class="product" '+attrs+'>x</div>'}}});
const feed={'111':prod('Tee','data-price="19,90" data-weight="400 g"'),'222':prod('Ebook','data-price="12,90" data-digital="yes"'),'333':prod('Boots','data-price="20" data-weight="1.8"')};
const cache={};
const ctx={JSON,Date,Math,String,parseInt,parseFloat,isNaN,RegExp,Infinity,encodeURIComponent,
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n],insertSheet:n=>(sheets[n]=mkSheet(n)),getUrl:()=>'u'}),getActiveSheet:()=>sheets['Orders'],
   getUi:()=>({alert:m=>console.log('  UI alert:',m),createMenu:()=>({addItem(){return this},addSeparator(){return this},addToUi(){}})}),
   newDataValidation:()=>({requireValueInList(){return this},setAllowInvalid(){return this},build(){return {}}})},
 ScriptApp:{getProjectTriggers:()=>triggers.slice(),deleteTrigger:t=>triggers.splice(triggers.indexOf(t),1),WeekDay:{MONDAY:'MONDAY'},
   newTrigger:f=>{const tb={everyDays(){return tb},onWeekDay(){return tb},atHour(){return tb},inTimezone(){return tb},create:()=>triggers.push({getHandlerFunction:()=>f})};return {forSpreadsheet:()=>({onEdit:()=>({create:()=>triggers.push({getHandlerFunction:()=>f})})}),timeBased:()=>tb}}},
 MailApp:{sendEmail:m=>mails.push(m)}, Session:{getEffectiveUser:()=>({getEmail:()=>'owner@x'}),getScriptTimeZone:()=>'Europe/Berlin'},
 Utilities:{formatDate:()=>'261104-171500'}, CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v})},
 UrlFetchApp:{fetch:(u)=>{ if(/feeds/.test(u)){const id=u.match(/default\/(\d+)/)[1];return {getResponseCode:()=>feed[id]?200:404,getContentText:()=>JSON.stringify(feed[id])}}
   return {getContentText:()=>home,getResponseCode:()=>200}}},
 ContentService:{createTextOutput:s=>({setMimeType:()=>s}),MimeType:{JSON:1}},Logger:{log:()=>{}}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2],'utf8')+";SETTINGS.BLOG_URL='https://x.blogspot.com';",ctx);
const post=o=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(o)}}));

let pass=0, fail=0; const ok=(c,n,i)=>{ if(c) pass++; else { fail++; console.log('FAIL · '+n+(i!==undefined?' · '+JSON.stringify(i):'')); } };
const cust={name:'Ana',phone:'+49 157 1',email:'ana@example.com',street:'Bahnhofstr. 1',postcode:'8001',city:'Zürich',country:'Switzerland'};
ctx.setup(); mails.length=0;
const O=()=>sheets['Orders'].rows, H=()=>O()[0], col=n=>H().indexOf(n), last=()=>O()[O().length-1];
if (!process.env.OTHER_OFF) {
  // 1. Other delivery with the buyer's own text
  let r=post({orderId:'BOO-1',method:'order',customer:{...cust,delivery:'*other*',deliveryOther:'  UPS   Express to my office ',payment:'PayPal'},items:[{id:'333',qty:1}]});
  ok(r.ok && r.total===20, 'Other delivery accepted, total = products only', r);
  ok(last()[col('Delivery')]==='Other: UPS Express to my office', 'sheet Delivery = "Other: <buyer text>" (spaces tidied)', last()[col('Delivery')]);
  ok(last()[col('Shipping')]==='', 'sheet Shipping left empty for the owner', last()[col('Shipping')]);
  ok(last()[col('Delivery time')]==='To be confirmed', 'sheet Delivery time = To be confirmed');
  const owner=mails.find(m=>/New order/.test(m.subject)), buyer=mails.find(m=>/received/.test(m.subject));
  ok(owner && /Own delivery:<\/strong> the buyer chose <strong>UPS Express to my office/.test(owner.htmlBody), 'owner email: yellow note with the buyer\'s delivery');
  ok(owner && /Shipping \(Other: UPS Express to my office\): to be confirmed/.test(owner.body) && /\+ shipping \(to be confirmed\)/.test(owner.body), 'owner plain text: shipping to be confirmed');
  ok(buyer && /To be confirmed/.test(buyer.htmlBody) && /Total \(without shipping\)/.test(buyer.htmlBody), 'buyer email: shipping To be confirmed, total without shipping');
  ok(buyer && !/paypal\.com\/paypalme/.test(buyer.htmlBody) && /Please don't pay yet/.test(buyer.htmlBody), 'buyer email: no PayPal pay-now link, "don\'t pay yet"');
  // 2. empty text refused
  r=post({orderId:'BOO-2',method:'order',customer:{...cust,delivery:'*other*',deliveryOther:'   '},items:[{id:'333',qty:1}]});
  ok(!r.ok && /delivered/.test(r.error), 'Other delivery without text refused', r);
  // 3. a normal option still works and is charged
  r=post({orderId:'BOO-3',method:'order',customer:{...cust,delivery:'DHL International',payment:'Bank transfer'},items:[{id:'333',qty:1}]});
  ok(r.ok && r.total===34.9, 'DHL International still charged 14,90', r);
  ok(last()[col('Shipping')]===14.9, 'sheet Shipping filled for DHL', last()[col('Shipping')]);
  // 4. reminders wait for the shipping price
  const row=O().findIndex(x=>x[col('Delivery')]==='Other: UPS Express to my office')+1, oid=O()[row-1][0];
  sheets['Orders'].rows[row-1][col('Payment')]='Bank transfer';
  ok(/Write the shipping price/.test(ctx.sendReminder_(row)), 'manual reminder refused while Shipping is empty');
  sheets['Orders'].rows[row-1][col('Received')]=new Date(Date.now()-10*86400000);
  ok(!ctx.unpaidOrders_(ctx.SpreadsheetApp.getActiveSpreadsheet(),3).some(x=>x.id===oid), 'automatic reminders skip it while Shipping is empty');
  sheets['Orders'].rows[row-1][col('Shipping')]=12; sheets['Orders'].rows[row-1][col('Total')]=32;
  ok(ctx.unpaidOrders_(ctx.SpreadsheetApp.getActiveSpreadsheet(),3).some(x=>x.id===oid && x.total===32), 'after the owner fills Shipping + Total, the reminder includes it with the new total');
  // 5. chat orders (WhatsApp) get the same handling in the sheet
  r=post({orderId:'BOO-4',method:'whatsapp',customer:{...cust,delivery:'*other*',deliveryOther:'Container to Mombasa'},items:[{id:'333',qty:1}]});
  ok(r.ok && last()[col('Delivery')]==='Other: Container to Mombasa' && last()[col('Shipping')]==='', 'WhatsApp order copy keeps the Other delivery', r);
} else {
  // switched off: falls back to the first real option, as before
  let r=post({orderId:'BOO-9',method:'order',customer:{...cust,delivery:'*other*',deliveryOther:'UPS'},items:[{id:'333',qty:1}]});
  ok(r.ok && last()[col('Delivery')]==='DHL International' && r.total===34.9, 'delivery_other: no → first real option charged', r);
}
console.log(`${pass}/${pass+fail} passed`); process.exit(fail?1:0);
