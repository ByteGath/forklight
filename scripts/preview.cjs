'use strict';

// A local demo of the shipped controls. No browser extension or GitHub session required.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const manifest = JSON.parse(read('extension/manifest.json'));
const content = manifest.content_scripts[0].js.map((file) => read('extension/' + file)).join('\n');
const sheets = 'data:text/css;base64,' + Buffer.from(read('extension/controls.css')).toString('base64');
const page = read('scripts/preview.html')
  .replace('/* PAGE_STYLES */', () => read('extension/site.css'))
  .replace('/* EXTENSION */', () => content)
  .replace('__CSS__', sheets)
  .replace('__VERSION__', manifest.version);
const output = path.join(root, 'dist');
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'Preview.html'), page);
