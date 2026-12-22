#!/usr/bin/env node
/**
 * scripts/gen-redirects.js — writes one redirect stub per line of data/redirects.json.
 *
 *   node scripts/gen-redirects.js           write the stubs
 *   node scripts/gen-redirects.js --check   write nothing, exit 1 if a stub is missing or different
 *
 * GitHub Pages has no server redirects, so each old URL keeps a small page: instant meta refresh,
 * canonical to the target, one visible link, no noindex. Refused: a target that has no file, a
 * target that is itself a redirect (no chains), and an old URL listed twice.
 */
const fs = require('fs');
const path = require('path');
const { redirectStub } = require('./lib/chrome.js');
const { isStub, fileFor } = require('./lib/strict-audit.js');

const ROOT = path.resolve(__dirname, '..');
const load = (root = ROOT) => JSON.parse(fs.readFileSync(path.join(root, 'data/redirects.json'), 'utf8')).redirects;
const stubFile = (from) => `${from.replace(/^\//, '')}index.html`;

function problems(list, root = ROOT) {
  const out = [];
  const seen = new Set();
  const sources = new Set(list.map((r) => r.from));
  for (const { from, to, label } of list) {
    if (!/^\/[a-z0-9/-]+\/$/.test(from)) out.push(`${from}: not a folder address`);
    if (seen.has(from)) out.push(`${from}: listed twice`);
    seen.add(from);
    if (!label) out.push(`${from}: no label for the visible link`);
    if (sources.has(to)) { out.push(`${from}: target ${to} is itself a redirect`); continue; }
    const f = fileFor(root, to);
    if (!f) out.push(`${from}: target ${to} has no file`);
    else if (isStub(fs.readFileSync(path.join(root, f), 'utf8'))) out.push(`${from}: target ${to} is a redirect stub`);
  }
  return out;
}

function main() {
  const list = load();
  const bad = problems(list);
  if (bad.length) { console.error(`gen-redirects: ${bad.length} problem(s)\n  ${bad.join('\n  ')}`); process.exit(1); }
  const check = process.argv.includes('--check');
  let changed = 0;
  for (const { from, to, label } of list) {
    const f = path.join(ROOT, stubFile(from));
    const html = redirectStub(to, label);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === html) continue;
    changed++;
    if (check) { console.log(`out of date: ${stubFile(from)}`); continue; }
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, html);
  }
  console.log(`gen-redirects: ${list.length} redirects, ${changed} ${check ? 'out of date' : 'written'}`);
  if (check && changed) process.exit(1);
}

module.exports = { load, problems, stubFile };
if (require.main === module) main();
