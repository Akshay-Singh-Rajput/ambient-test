// Writes ambient-display/offline.appcache. Run after changing display files: node tools/stamp-offline.js
// iOS 9 only downloads an update when this file changes, so it carries a fingerprint of the others.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DISPLAY = path.join(__dirname, '..', 'ambient-display');
const CONFIG = 'config/config.json';
const read = (file) => fs.readFileSync(path.join(DISPLAY, file), 'utf8').replace(/\r\n/g, '\n');

function build() {
  const page = read('index.html');
  const linked = Array.from(page.matchAll(/(?:src|href)="((?:css|js|providers)\/[^"]+)"/g), (m) => m[1]);
  const photos = (JSON.parse(read(CONFIG)).photos.items || []).map((p) => p.src).filter((src) => !/^https?:/.test(src));
  const files = ['index.html', ...linked, ...photos];

  // config.json is left out of the fingerprint: it is re-read on its own.
  const hash = crypto.createHash('sha1');
  files.forEach((file) => hash.update(file + '\n' + read(file)));

  return ['CACHE MANIFEST', '# version ' + hash.digest('hex').slice(0, 12), '',
    'CACHE:', './', ...files, CONFIG, '', 'NETWORK:', '*', ''].join('\n');
}

module.exports = { build, file: path.join(DISPLAY, 'offline.appcache') };

if (require.main === module) {
  fs.writeFileSync(module.exports.file, build());
  console.log('Wrote ' + module.exports.file);
}
