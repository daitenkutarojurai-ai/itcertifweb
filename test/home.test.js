// The homepage: size, structure, numbers from data/index.json, and links that work without JavaScript.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { counts } = require('../scripts/lib/home-page.js');
const S = require('../scripts/lib/strict-audit.js');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = read('index.html');
const main = html.match(/<main[\s\S]*<\/main>/)[0];
const index = JSON.parse(read('data/index.json'));
const packs = index.brands.flatMap((b) => b.packs || []);
const text = (h) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').trim();

test('home: under 45 KB, six sections, at most 450 words outside the exam list', () => {
  assert.ok(Buffer.byteLength(html) < 45 * 1024);
  assert.equal((main.match(/^ {2,4}<section /gm) || []).length, 6);
  const words = text(main.replace(/<ul class="exam-names">[\s\S]*?<\/ul>/, '')).split(/\s+/).length;
  assert.ok(words <= 450, `${words} words`);
  assert.doesNotMatch(html, /<canvas|<style/);
});

test('home: stories come before the exams', () => {
  const at = (x) => { const i = main.indexOf(x); assert.ok(i > 0, x); return i; };
  assert.ok(at('id="dom"') < at('id="h-stories"') && at('id="h-stories"') < at('data-demo="xz"') && at('data-demo="xz"') < at('id="h-exams"'));
});

test('home: the dominoes are on disk and small enough for a phone', () => {
  const files = html.match(/\/src\/assets\/hero\/[\w.-]+/g);
  assert.deepEqual([...new Set(files)].sort(), ['tall.mp4', 'tall.webp', 'wide.mp4', 'wide.webp'].map((f) => `/src/assets/hero/dominoes-${f}`));
  for (const [f, kb] of [['tall.webp', 40], ['wide.webp', 80], ['tall.mp4', 500], ['wide.mp4', 900]]) {
    assert.ok(fs.statSync(path.join(ROOT, 'src/assets/hero', `dominoes-${f}`)).size < kb * 1024, f);
  }
});

test('home: every number comes from data/index.json', () => {
  const live = packs.filter((p) => p.available !== false && ['live', 'changing'].includes(p.status));
  const num = (id) => Number(html.match(new RegExp(`id="${id}">([\\d,]+)<`))[1].replace(/,/g, ''));
  assert.equal(num('n-exams'), live.length);
  assert.equal(num('n-questions'), live.reduce((n, p) => n + p.question_count, 0));
  assert.deepEqual(counts(index), { exams: num('n-exams'), questions: num('n-questions') });
  const rows = [...html.matchAll(/<li data-pack="([^"]+)">.*?<span>([\d,]+)<\/span><\/li>/g)];
  assert.ok(rows.length >= 15);
  for (const [, id, n] of rows) assert.equal(Number(n.replace(/,/g, '')), packs.find((p) => p.id === id).question_count, id);
});

test('home: question_count is the real size of every question file', () => {
  for (const p of packs) {
    if (p.available === false) continue;
    assert.equal(p.question_count, JSON.parse(read(`data/${p.file}`)).questions.length, p.id);
  }
});

test('home: all links work in the HTML itself', () => {
  for (const m of html.matchAll(/<a\b[^>]*href="(\/[^"#]*)/g)) assert.ok(S.fileFor(ROOT, m[1].split('?')[0]), `${m[1]} has no file`);
  assert.match(html, /<!-- cq-videos:start -->[\s\S]*<!-- cq-videos:end -->/);
  assert.match(html, /<!-- cq-social:start -->[\s\S]*<!-- cq-social:end -->/);
});

test('video posters on disk', () => {
  for (const v of JSON.parse(read('data/videos.json')).videos) assert.ok(fs.existsSync(path.join(ROOT, `assets/video-posters/${v.poster || v.id}.webp`)), v.id);
});

const BANNED = ['written by engineers', 'engineer-reviewed', 'sat the exam', 'fixed in days', 'reviewed weekly', 'no llm', 'mapped to official', 'pass rate'];
test('home, about and courses make no unsupported claim', () => {
  for (const f of ['index.html', ...S.htmlFiles(ROOT, 'learning'), 'about/index.html'].filter((x) => fs.existsSync(path.join(ROOT, x)))) {
    const t = read(f).toLowerCase();
    for (const b of BANNED) assert.ok(!t.includes(b), `${f}: "${b}"`);
  }
});

test('about: says that the object pictures are made with AI and the dominoes are a 3D scene', () => {
  const about = text(read('about/index.html').match(/<main[\s\S]*<\/main>/)[0]);
  assert.match(about, /made with an AI image model/);
  assert.match(about, /dominoes on the homepage are a 3D scene/);
});
