// The strict content audit must fail on each kind of broken wiring.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const S = require('../scripts/lib/strict-audit.js');
const { apply } = require('../scripts/sync-header.js');
const { block, html: retheme } = require('../scripts/retheme.js');

function site(files, run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-audit-'));
  for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); }
  try { return run(root); } finally { fs.rmSync(root, { recursive: true }); }
}
const map = (...u) => u.map((x) => `<loc>https://zerodaystories.com${x}</loc>`).join('');
const stub = '<meta http-equiv="refresh" content="0; url=/a/" />';
const noindex = '<meta name="robots" content="noindex, follow" />';

test('sitemaps: missing, stub, noindex and double entries are reported from both files', () => {
  const out = site({
    'sitemap.xml': map('/', '/gone/', '/old/', '/p.html'), 'sitemap-exams.xml': map('/exams/x/', '/'),
    'index.html': 'home', 'old/index.html': stub, 'p.html': noindex, 'exams/x/index.html': 'ok',
  }, S.sitemapProblems);
  assert.equal(out.length, 4);
  for (const re of [/gone.*no file/, /old.*redirect stub/, /p\.html.*noindex/, /listed twice/]) assert.ok(out.some((x) => re.test(x)), String(re));
});

test('links: missing pages and stubs are reported, everything else is not', () => {
  const out = site({
    'index.html': '<a href="/a/">1</a><a href="/gone/">2</a><a class="x" href=\'/old/\'>3</a><a href="b.html?x=1#y">4</a><a href="#z">5</a><a href="mailto:a@b.c">6</a><a href="https://example.com/no/">7</a><a href="https://zerodaystories.com/gone2/">8</a><script>var s=\'<a href="/js/">\'</script><!-- <a href="/c/"> -->',
    'a/index.html': '<a href="../b.html">ok</a><a href="missing/">bad</a>', 'b.html': '<a href="/a">ok</a>', 'old/index.html': stub,
  }, S.linkProblems);
  assert.deepEqual(out.map((x) => x.split(':')[0]).sort(), ['/a/missing/', '/gone/', '/gone2/', '/old/']);
  assert.match(out.find((x) => x.startsWith('/old/')), /redirect stub/);
});

test('exam pages: an indexable page that breaks the rule is reported', () => {
  const files = { 'exams/x/index.html': 'page', 'exams/y/index.html': noindex, 'exams/z/index.html': 'page', 'exams/index.html': stub };
  const out = site(files, (r) => S.examPageProblems(r, [{ slug: 'x', problems: ['status is retired'] }, { slug: 'y', problems: ['no'] }]));
  assert.ok(out.some((x) => /exams\/x\/.*status is retired/.test(x)));
  assert.ok(out.some((x) => /exams\/x\/.*only 0 complete/.test(x)));
  assert.ok(out.some((x) => /exams\/z\/.*not in data/.test(x)));
  assert.ok(!out.some((x) => /exams\/y\//.test(x)));
});

test('sync-header: four links, one footer, idempotent, custom footer kept', () => {
  const page = (foot) => `<html lang="en"><head><link rel="stylesheet" href="/src/styles/main.css?v=1" /></head><body><header class="web-header">old</header><p>x</p>${foot}<script src="/a.js?v=1"></script></body></html>`;
  const one = apply(page(''), '/news/x/').html;
  assert.equal((one.match(/<nav class="web-header-links"[\s\S]*?<\/nav>/)[0].match(/<a /g) || []).length, 4);
  assert.equal((one.match(/<footer/g) || []).length, 1);
  assert.ok(one.indexOf('<footer') < one.indexOf('/a.js') && one.indexOf('<footer') > one.indexOf('<p>x</p>'));
  assert.ok(one.indexOf('site.css') > one.indexOf('main.css'));
  assert.equal(apply(one, '/news/x/').status, 'unchanged');
  assert.match(apply(page('<footer class="web-footer" data-custom>mine</footer>'), '/').html, /data-custom>mine</);
  assert.equal(apply(stub, '/x/').status, 'stub');
});

test('retheme: known colours become tokens by role, unknown ones are left and listed', () => {
  const ctx = { file: 'x', unknown: [] };
  assert.equal(block('color:#e8edf8;background:#0c1120', ctx), 'color:var(--cq-ink);background:var(--cq-form)');
  assert.match(block('background:linear-gradient(135deg, #3b82f6, #2563eb);color:#fff', ctx), /background:var\(--cq-ink\);color:var\(--cq-sheet\)/);
  assert.equal(ctx.unknown.length, 0);
  assert.equal(block('color:#123457', ctx), 'color:#123457');
  assert.equal(ctx.unknown.length, 1);
  const page = '<html lang="en"><head><style>.a{color:#cfd6e6}</style></head><body style="background:#06080f"></body></html>';
  const once = retheme(page, ctx);
  assert.match(once, /<html lang="en" class="cq-light">/);
  assert.equal(retheme(once, ctx), once);
});
