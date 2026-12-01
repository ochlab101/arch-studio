import { readFileSync, readdirSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const studioMark = Buffer.from(
  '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',
  'base64',
);

const manifest = JSON.parse(readFileSync('production-manifest.json','utf8'));
const names = readdirSync('bundle').filter(x => /^part-\d{3}\.txt$/.test(x)).sort();
assert.deepEqual(names, Array.from({length:17}, (_,i) => 'part-'+String(i).padStart(3,'0')+'.txt'));
const files = {'flow-editor.js': Buffer.concat(names.map(n=>readFileSync('bundle/'+n))), 'flow-editor.css':readFileSync('flow-editor.css'), 'index.html':readFileSync('index.html')};
for (const [name, data] of Object.entries(files)) {
  assert.equal(data.length, manifest.files[name].bytes, name+' byte length');
  assert.equal(createHash('sha256').update(data).digest('hex'), manifest.files[name].sha256, name+' SHA-256');
}
// Apply local branding after validating the recovered production snapshot.
function replaceBranding(name, original, replacement) {
  const source = files[name].toString('utf8');
  assert.equal(source.split(original).length, 2, name + ' branding placeholder');
  files[name] = Buffer.from(source.replace(original, replacement));
}

replaceBranding(
  'index.html',
  'https://www.khanbank.com/assets/images/favicon.png',
  '/architecture-studio-mark.png',
);
replaceBranding(
  'flow-editor.js',
  'src:`https://www.khanbank.com/uploaded/images/2022/Oct/khanbank-en.png`,alt:`Khan Bank`',
  'src:`/architecture-studio-mark.png`,alt:`Architecture Studio`',
);
files['architecture-studio-mark.png'] = studioMark;

rmSync('dist',{recursive:true,force:true});
mkdirSync('dist',{recursive:true});
for (const [name,data] of Object.entries(files)) writeFileSync('dist/'+name,data);
execFileSync(process.execPath,['--check','dist/flow-editor.js'],{stdio:'inherit'});
console.log('Production snapshot: source SHA-256 checks, local branding and JavaScript syntax passed.');
