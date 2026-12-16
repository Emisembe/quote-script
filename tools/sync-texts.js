/*
 * Copies the app texts from docs/texts.js (the one source) into
 * apps-script/Texts.gs, so the server can fill the "App Texts" tab and
 * translate its own messages. Run after changing docs/texts.js:
 *   node tools/sync-texts.js        (npm test fails if you forget)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadTexts() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'docs', 'texts.js'), 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(src, ctx);
  return ctx.window.COOP_TEXTS;
}

function render(texts) {
  const lines = Object.keys(texts).map((k) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(texts[k]));
  return '// GENERATED from docs/texts.js by tools/sync-texts.js. Do not edit here: edit docs/texts.js and run the tool.\n' +
    '// Your own wording goes in the Sheet\'s "App Texts" tab, column "Your Text".\n' +
    'var DEFAULT_APP_TEXTS = {\n' + lines.join(',\n') + '\n};\n';
}

module.exports = { loadTexts, render };
if (require.main === module) {
  const out = path.join(__dirname, '..', 'apps-script', 'Texts.gs');
  fs.writeFileSync(out, render(loadTexts()));
  console.log('Wrote', out, Object.keys(loadTexts()).length, 'texts');
}
