'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const S = require('../scripts/lib/strict-audit.js');
const redirects = require('../scripts/gen-redirects.js');
const sitemap = require('../scripts/gen-sitemap.js');
const { loadModel } = require('../scripts/gen-exam-pages.js');

const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://zerodaystories.com';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const model = loadModel();
const pages = S.htmlFiles(ROOT).map((f) => ({ f, html: read(f) }));
const kept = pages.filter((p) => !S.isStub(p.html));
const list = (xs) => xs.slice(0, 20).join('\n');
const same = (gen) => gen.build(model).filter((p) => read(`${p.url.slice(1)}index.html`) !== p.html).map((p) => p.url);

/** Every pack id linked from a page or a stub target must be an available pack. */
const badPacks = (html) => [...html.matchAll(/train\.html\?pack=([^&"'#]+)/g)].map((m) => decodeURIComponent(m[1])).filter((id) => /^[a-z0-9-]+$/.test(id) && !model.byPack.has(id));

test('every address of the old sitemap still has a page or a stub', () => {
  // The 415 addresses of sitemap.xml before the reshape of December 2026.
  const old = read('test/fixtures/old-sitemap-urls.txt').trim().split('\n');
  assert.strictEqual(old.length, 415);
  assert.strictEqual(list(old.filter((u) => !S.fileFor(ROOT, u.slice(ORIGIN.length)))), '');
});

test('redirects.json is valid: targets exist, no chains, no duplicates', () => {
  assert.strictEqual(list(redirects.problems(redirects.load())), '');
});

test('each stub is the generated one: refresh, canonical, one link, no noindex', () => {
  const all = redirects.load();
  for (const r of all) {
    const f = redirects.stubFile(r.from);
    const html = fs.readFileSync(path.resolve(ROOT, f), 'utf8');
    assert.match(html, /<meta http-equiv="refresh" content="0; ?url=/i, f);
    assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}${r.to.replace(/&/g, '&amp;')}"`), `${f}: canonical`);
    assert.strictEqual((html.match(/<a\b/g) || []).length, 1, `${f}: one link`);
    assert.ok(!S.isNoindex(html), `${f}: noindex`);
    assert.deepStrictEqual(badPacks(html), [], f);
  }
});

test('no kept page links to a removed section or carries lang="fr" in the index', () => {
  const gone = /\/(salaire|failbase|devstack|tool-radar|prompt-dungeon|reality-check|tech-universe|guilds)\//;
  assert.strictEqual(list(kept.filter((p) => gone.test(p.html)).map((p) => p.f)), '');
  assert.strictEqual(list(kept.filter((p) => !S.isNoindex(p.html) && /<html[^>]*\blang="fr/i.test(p.html)).map((p) => p.f)), '');
});

test('practice links on kept pages use packs that exist', () => {
  assert.strictEqual(list(kept.flatMap((p) => badPacks(p.html).map((id) => `${p.f}: ${id}`))), '');
});

test('sitemap.xml is up to date, has no exam page, and both sitemaps stay near 160 addresses', () => {
  const urls = sitemap.urls();
  assert.strictEqual(read('sitemap.xml'), sitemap.render(urls), 'run npm run gen-sitemap');
  assert.ok(!urls.some((u) => u.includes('/exams/')));
  assert.strictEqual(list(S.sitemapProblems(ROOT)), '');
  assert.ok(S.sitemapUrls(ROOT).length <= 160, String(S.sitemapUrls(ROOT).length));
});

test('the stories used in videos are real pages, and the feed has only indexed stories', () => {
  for (const s of ['facebook-bgp-outage-2021', 'gitlab-database-deletion-2017', 'aws-s3-outage-2017', 'left-pad-broke-the-internet']) {
    const html = read(`news/${s}/index.html`);
    assert.ok(!S.isStub(html) && !S.isNoindex(html), s);
  }
  for (const a of JSON.parse(read('data/news.json')).articles) assert.ok(!S.isNoindex(read(`news/${a.id}/index.html`)), a.id);
});

test('careers and compare pages match their data', () => {
  for (const g of ['gen-career-pages', 'gen-compare-pages']) {
    assert.deepStrictEqual(same(require(`../scripts/${g}.js`)), [], `run node scripts/${g}.js`);
  }
});

test('weekly post: current exams, working links, no repeat from one week to the next', () => {
  const w = require('../scripts/social-weekly.cjs');
  const start = w.postDate(null, new Date('2026-12-22T00:00:00Z'));
  assert.strictEqual(w.isoWeek(start), 52);
  let before = null;
  for (let i = 0; i < 26; i++) {
    const post = w.questionPost(new Date(+start + i * 7 * 86400000), model);
    assert.ok(post, `week +${i}`);
    assert.ok(['live', 'changing'].includes(post.status), post.pack);
    assert.strictEqual(w.linkProblem(post.link, model), null);
    assert.notStrictEqual(post.pack, before);
    before = post.pack;
  }
});
