#!/usr/bin/env node
/**
 * scripts/gen-sitemap.js — writes sitemap.xml: every page that may be indexed and is not in
 * sitemap-exams.xml (written by gen-exam-pages.js).
 *
 *   node scripts/gen-sitemap.js [--check]     (npm run gen-sitemap)
 *
 * Left out: redirect stubs, noindex pages, /exams/, and any page whose canonical is another URL.
 */
const fs = require('fs');
const path = require('path');
const { isStub, isNoindex, htmlFiles } = require('./lib/strict-audit.js');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://zerodaystories.com';

function urls(root = ROOT) {
  const exams = new Set((fs.readFileSync(path.join(root, 'sitemap-exams.xml'), 'utf8').match(/<loc>[^<]+/g) || []).map((x) => x.slice(5)));
  const out = [];
  for (const f of htmlFiles(root)) {
    const rel = path.relative(root, path.resolve(root, f)).split(path.sep).join('/');
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    if (isStub(html) || isNoindex(html) || rel.startsWith('exams/')) continue;
    const url = `${SITE}/${rel.replace(/(^|\/)index\.html$/, '$1')}`;
    const canon = (html.match(/<link[^>]+rel="canonical"[^>]*href="([^"]+)"/) || html.match(/<link[^>]+href="([^"]+)"[^>]*rel="canonical"/) || [])[1];
    if (canon !== url || exams.has(url)) continue;
    out.push(url);
  }
  return out.sort();
}
const render = (list) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${list.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`;

module.exports = { urls, render };
if (require.main === module) {
  const list = urls();
  const file = path.join(ROOT, 'sitemap.xml');
  if (process.argv.includes('--check')) {
    const same = fs.readFileSync(file, 'utf8') === render(list);
    console.log(same ? `gen-sitemap: ${list.length} pages, up to date` : 'gen-sitemap: sitemap.xml is out of date, run npm run gen-sitemap');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(file, render(list));
  console.log(`gen-sitemap: ${list.length} pages`);
}
