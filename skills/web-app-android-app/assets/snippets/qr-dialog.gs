// ---- Apps Script: a menu item that shows the web app address as a QR code for the Android app's "Scan the QR code".
// The /exec address cannot be read reliably from the script (getService().getUrl() may give the /dev address), so
// the owner pastes it once into a Settings cell after "Deploy > New deployment > Web app".
function onOpen() {
  SpreadsheetApp.getUi().createMenu('My app')
    .addItem('Connect the Android app (QR code)', 'showAppQr')
    .addToUi();
}

function showAppQr() {
  var url = String(getSetting_('Phone app address') || '').trim();   // your own Settings reader
  if (!/^https:\/\/script\.google\.com\/(a\/[\w.-]+\/)?macros\/s\/[\w-]{20,}\/exec$/.test(url)) {
    SpreadsheetApp.getUi().alert('First publish the app (Deploy > New deployment > Web app) and paste its address ' +
      '(ending in /exec) into Settings › Phone app address.');
    return;
  }
  var html = '<div style="font:15px Arial;text-align:center">' +
    '<p>On the phone: open the app › <b>Scan the QR code</b>.</p>' +
    '<div id="qr" style="display:inline-block;padding:10px;background:#fff"></div>' +
    '<p style="font-size:12px;word-break:break-all;color:#555">' + url + '</p></div>' +
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>' +
    '<script>try{var q=qrcode(0,"M");q.addData(' + JSON.stringify(url).replace(/</g, '\\u003c') + ');q.make();' +
    'document.getElementById("qr").innerHTML=q.createSvgTag({cellSize:5,margin:2});}' +
    'catch(e){document.getElementById("qr").textContent="Copy the address below into the app.";}</script>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(420).setHeight(470), 'Connect the Android app');
}
