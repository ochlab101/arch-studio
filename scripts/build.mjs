import { readFileSync, readdirSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const manifest = JSON.parse(readFileSync('production-manifest.json', 'utf8'));
const names = readdirSync('bundle').filter(x => /^part-\d{3}\.txt$/.test(x)).sort();
assert.deepEqual(names, Array.from({ length: 17 }, (_, i) => 'part-' + String(i).padStart(3, '0') + '.txt'));

const files = {
  'flow-editor.js': Buffer.concat(names.map(name => readFileSync('bundle/' + name))),
  'flow-editor.css': readFileSync('flow-editor.css'),
  'index.html': readFileSync('index.html'),
  'logo.webp': readFileSync('logo.webp'),
  'favicon.webp': readFileSync('favicon.webp'),
};

for (const [name, data] of Object.entries(files)) {
  assert.equal(data.length, manifest.files[name].bytes, name + ' byte length');
  assert.equal(createHash('sha256').update(data).digest('hex'), manifest.files[name].sha256, name + ' SHA-256');
}

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
for (const [name, data] of Object.entries(files)) writeFileSync('dist/' + name, data);
execFileSync(process.execPath, ['--check', 'dist/flow-editor.js'], { stdio: 'inherit' });
console.log('Production bundle, local logo/favicon hashes and JavaScript syntax verified.');
