// Course pages, course list and the tools: built from data, complete without JavaScript.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const S = require('../scripts/sync-course-ctas.js');
const { STARTS } = require('../scripts/lib/tool-pages.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { courses } = JSON.parse(read('data/courses.json'));
const exams = new Map(JSON.parse(read('data/exams.json')).exams.map((e) => [e.slug, e]));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const noindex = (h) => /<meta name="robots" content="noindex/.test(h);

test('course pages and the course list are up to date', () => {
  for (const [f, html] of Object.entries(S.build().files)) assert.equal(read(f), html, `${f} is out of date, run node scripts/sync-course-ctas.js`);
});

test('the course list links to all 28 courses, exams you can book first', () => {
  const hub = read('learning/index.html');
  assert.equal(courses.length, 28);
  const [now, old] = hub.split('<h2>Older exams</h2>');
  for (const c of courses) assert.ok((c.index === false ? old : now).includes(`href="/learning/${c.id}/"`), c.id);
});

test('nine courses for old exams are noindex and say so, the others can be indexed', () => {
  const off = courses.filter((c) => c.index === false).map((c) => c.id).sort();
  assert.deepEqual(off, ['aws-ans-c01', 'aws-dva-c02', 'aws-scs-c02', 'aws-soa-c02', 'az-500', 'comptia-a-plus', 'comptia-linux', 'comptia-pentest-plus', 'ms-900']);
  for (const c of courses) {
    const html = read(`learning/${c.id}/index.html`);
    assert.equal(noindex(html), off.includes(c.id), c.id);
    if (off.includes(c.id)) assert.match(html, /<p class="notice">/, c.id);
  }
});

test('course facts equal data/exams.json', () => {
  const keys = { status: 'Status', code: 'Code', version: 'Version' };
  for (const c of courses) {
    const e = exams.get(c.exam);
    const table = read(`learning/${c.id}/index.html`).match(/<table class="facts">([\s\S]*?)<\/table>/)[1];
    const allowed = new Set((e.facts || []).filter((f) => f.value).map((f) => f.value));
    for (const [, k, v] of table.matchAll(/<tr><th scope="row">([\s\S]*?)<\/th><td>([\s\S]*?)<\/td><\/tr>/g)) {
      const value = text(v.replace(/<a class="src"[\s\S]*?<\/a>/, '')).trim();
      if (value === 'Not confirmed yet' || k === keys.status) continue;
      if (k === keys.code) assert.equal(value, e.code, c.id);
      else if (k === keys.version) assert.ok(value.includes(e.version), `${c.id}: ${value}`);
      else assert.ok(allowed.has(value), `${c.id}: "${k}: ${value}" is not in data/exams.json`);
    }
  }
});

test('lessons have a contents list that works, and no unfilled question boxes', () => {
  for (const c of courses) {
    const html = read(`learning/${c.id}/index.html`);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${c.id}: an id is used twice`);
    const toc = [...html.match(/<nav class="toc"[\s\S]*?<\/nav>/)[0].matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    assert.ok(toc.length > 3 && toc.every((x) => ids.includes(x)), c.id);
    assert.doesNotMatch(html, /mini-quiz|cert-nudge|003 exam/, c.id);
    assert.ok((html.match(/class="q"/g) || []).length > 0, `${c.id}: no practice question`);
  }
});

test('all cheatsheet entries and one anchor per topic are in the HTML', () => {
  const d = JSON.parse(read('data/cheatsheets.json'));
  const html = read('cheatsheets/index.html');
  assert.equal(d.entries.length, 148);
  assert.equal((html.match(/<dt>/g) || []).length, 148);
  for (const c of d.categories) assert.ok(html.includes(`<section id="${c.id}"`) && html.includes(`href="#${c.id}"`), c.id);
});

test('the quiz has a suggestion for every answer, and links that exist', () => {
  const html = read('career-quiz/index.html');
  const values = (n) => [...html.matchAll(new RegExp(`name="${n}" value="([^"]+)"`, 'g'))].map((m) => m[1]);
  for (const f of values('field')) for (const l of values('level')) assert.ok(html.includes(`data-start="${f}-${l}"`), `${f}-${l}`);
  for (const [, u] of html.matchAll(/href="(\/(?:exams|careers)\/[^"#?]*)"/g)) assert.ok(fs.existsSync(path.join(ROOT, u, 'index.html')), u);
  for (const s of Object.values(STARTS)) assert.ok(exams.get(s[1]), s[1]);
});

test('the study planner is in English and knows the packs that exam pages link to', () => {
  const html = read('study-planner/index.html') + read('src/planner.js');
  assert.doesNotMatch(html, /Semaine|Révision|Examens blancs|Ton planning|Débutant/);
  for (const e of exams.values()) if (e.exam_page) assert.ok(html.includes(`<option value="${e.pack_id}"`), e.pack_id);
});

test('every exam in the study planner has topics', () => {
  const options = read('study-planner/index.html').match(/<option value="[^"]+"[^>]* data-hours=[^>]*>/g);
  assert.ok(options.length > 100);
  assert.deepEqual(options.filter((o) => !/ data-(topics|path)="/.test(o)), []);
  for (const e of exams.values()) if (e.plan_topics) assert.equal(e.domains.length, 0, `${e.slug}: official topics replace plan_topics`);
});
