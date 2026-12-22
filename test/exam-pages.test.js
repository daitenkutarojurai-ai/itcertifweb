// Exam pages: the index rule, the generator, and (when data/exams.json is there) the real pages.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const R = require('../scripts/lib/exam-rules.js');
const G = require('../scripts/gen-exam-pages.js');
const S = require('../scripts/lib/strict-audit.js');

const ROOT = path.resolve(__dirname, '..');
const DATE = '2026-12-22';
const ccna = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/free/ccna.json'), 'utf8')).questions;
const clean = ccna.filter((q) => !R.giveaway(q));
const statics = (n, url = 'https://www.cisco.com/doc') => clean.slice(0, n).map((q) => ({ id: q.id, source_url: url, checked_on: DATE }));
const rec = (o = {}) => ({
  slug: 'ccna', pack_id: 'ccna', vendor: 'Cisco', vendor_page: 'cisco', name: 'CCNA', code: '200-301', version: 'v1.1', status: 'live',
  status_source: { url: 'https://www.cisco.com/x', official: true, checked_on: DATE },
  starts_on: null, last_day: null, replaced_by: null, next_version: null, facts: [], domains: [], domains_source: null, traps: [],
  course: null, compare: null, exam_page: true, static_questions: statics(20), ...o,
});
function build(...exams) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cq-exams-')), 'exams.json');
  fs.writeFileSync(f, JSON.stringify({ checked_on: DATE, exams }));
  try { return G.build({ data: f }); } finally { fs.rmSync(path.dirname(f), { recursive: true }); }
}

test('index rule: a complete record passes, each broken part fails', () => {
  assert.deepEqual(R.indexProblems(rec(), ccna, DATE), []);
  const bad = (o, bank = ccna) => R.indexProblems(rec(o), bank, DATE).join('; ');
  assert.match(bad({ status: 'retired' }), /status is retired/);
  assert.match(bad({ last_day: '2026-01-01' }), /status is retired/);
  assert.match(bad({ status_source: null }), /not confirmed/);
  assert.match(bad({ status_source: { url: 'https://blog.example.com', official: true, checked_on: DATE } }), /not confirmed/);
  assert.match(bad({ bank_version: 'v1.0' }), /written for v1\.0/);
  assert.match(bad({}, ccna.slice(0, 39)), /only 39 questions/);
  assert.match(bad({ static_questions: statics(19) }), /only 19 static/);
  assert.match(bad({ static_questions: statics(20, 'https://blog.example.com/a') }), /official/);
  assert.match(bad({ static_questions: statics(20).map((s) => ({ ...s, checked_on: null })) }), /only 0 static/);
});

test('giveaway: comments in options and a clearly longer right answer', () => {
  const q = (options, correct = 0) => ({ options, correct });
  assert.equal(R.giveaway(q(['OSPF', 'EIGRP', 'RIP', 'BGP'])), null);
  assert.match(R.giveaway(q(['OSPF', 'EIGRP — that is Cisco only', 'RIP', 'BGP'])), /comment/);
  assert.match(R.giveaway(q(['A long and careful right answer with every detail in it', 'No', 'Yes', 'Maybe'])), /longer/);
});

test('generator: same input, same output', () => {
  assert.deepEqual(build(rec()).files, build(rec()).files);
});

test('generator: an indexable page is indexed, listed and complete without JavaScript', () => {
  const { files } = build(rec());
  const html = files['exams/ccna/index.html'];
  assert.ok(!S.isNoindex(html));
  assert.equal(S.completeQuestions(html), 20);
  assert.match(files['sitemap-exams.xml'], /\/exams\/ccna\//);
  assert.match(html, /<h1>CCNA <span class="nobr">200-301<\/span> practice questions<\/h1>/);
  assert.doesNotMatch(html, /"@type":"(Quiz|FAQPage|Course)"/);
});

test('generator: a page that breaks the rule is noindex and not in the sitemap', () => {
  const { files } = build(rec({ static_questions: statics(5) }));
  assert.ok(S.isNoindex(files['exams/ccna/index.html']));
  assert.doesNotMatch(files['sitemap-exams.xml'], /\/exams\/ccna\//);
});

test('generator: nothing is invented and facts without a source are not shown', () => {
  const { files } = build(rec({ facts: [{ key: 'price', label: 'Price', value: '999 USD', source_url: null, checked_on: DATE }] }));
  const html = files['exams/ccna/index.html'];
  assert.doesNotMatch(html, /999 USD/);
  assert.match(html, /Price<\/th><td><span class="muted">Not confirmed yet/);
});

test('generator: a date from a third party is marked as not confirmed', () => {
  const { files } = build(rec({ status: 'changing', last_day: '2027-02-02', status_source: { url: 'https://example.com', official: false, checked_on: DATE } }));
  assert.match(files['exam-changes/index.html'], /reported, not confirmed by the vendor/);
  assert.ok(S.isNoindex(files['exams/ccna/index.html']));
});

test('generator: an exam that ended is never shown as live', () => {
  const { files } = build(rec({ last_day: '2026-08-31' }));
  for (const [f, html] of Object.entries(files)) assertNoFalseLive(f, html, ['CCNA 200-301']);
  assert.match(files['certifications/cisco.html'], /Exams that are over/);
});

function assertNoFalseLive(file, html, names) {
  for (const m of html.replace(/<span class="nobr">([^<]*)<\/span>/g, '$1').matchAll(/<(li|tr)\b[^>]*data-find[\s\S]*?<\/\1>/g)) {
    if (names.some((n) => m[0].includes(`>${n}<`))) assert.doesNotMatch(m[0], /st-(live|changing)/, `${file}: retired exam shown as live`);
  }
}

test('service worker precaches only files that exist', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const list = sw.match(/PRECACHE_URLS = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  const generated = new Set(['/exam-changes/', '/certifications/']);
  const missing = list.filter((u) => !S.fileFor(ROOT, u.split('?')[0]) && !(generated.has(u) && !fs.existsSync(path.join(ROOT, 'data/exams.json'))));
  assert.deepEqual(missing, []);
});

const real = path.join(ROOT, 'data/exams.json');
test('real data: pages on disk match the data and the rule', { skip: !fs.existsSync(real) && 'data/exams.json is not there yet' }, () => {
  const { files, model } = G.build();
  const retired = model.data.exams.filter((e) => R.effectiveStatus(e, model.today) === 'retired').map((e) => G.title(e).replace(/&/g, '&amp;'));
  for (const [f, html] of Object.entries(files)) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is missing, run npm run gen-exams`);
    assert.equal(fs.readFileSync(path.join(ROOT, f), 'utf8'), html, `${f} is out of date, run npm run gen-exams`);
    assertNoFalseLive(f, html, retired);
  }
  for (const e of model.exams) {
    const html = files[`exams/${e.slug}/index.html`];
    assert.equal(S.isNoindex(html), !e.indexable, e.slug);
    if (e.indexable) assert.ok(S.completeQuestions(html) >= R.MIN_STATIC, `${e.slug}: fewer than ${R.MIN_STATIC} complete questions`);
    for (const f of e.rec.facts || []) if (f.value) assert.ok(f.source_url && R.ISO.test(f.checked_on || ''), `${e.slug}: ${f.key} has no source or date`);
  }
});
