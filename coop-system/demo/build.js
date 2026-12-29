// Builds the stand-alone demo page from the real app's look (Styles.html, Icons.html)
// and the demo's own content (src/demo-body.html). Run: node demo/build.js
// The demo never calls Google and is not part of the real app.
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, '..', 'apps-script');
const read = f => fs.readFileSync(f, 'utf8');
const html = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
  '<title>Coop System demo</title>\n' +
  '<meta name="claude:search" content="An interactive walkthrough of a savings and loans cooperative app, for explanation only, with made-up data. ' +
  'Step through applying to join, signing an agreement on a phone, staff approval, the member account, a loan calculator, exchange rates and calling a teller. ' +
  'A phone mock-up sits beside plain explanations of what the system does behind each screen.">\n' +
  read(path.join(app, 'Styles.html')) + '\n</head>\n<body>\n' +
  read(path.join(app, 'Icons.html')) + '\n' + read(path.join(__dirname, 'src', 'demo-body.html')) + '\n</body>\n</html>\n';
fs.writeFileSync(path.join(__dirname, 'Coop-System-Demo.html'), html);
console.log('wrote demo/Coop-System-Demo.html', html.length, 'bytes');
