// Stories, the daily five and the password test: pages match their data, every fact has a source.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const P = require('../scripts/lib/story-pages.js');
const { files } = require('../scripts/gen-stories.js');
const daily = require('../src/daily-five.js');
const pw = require('../src/password-score.js');

const ROOT = path.resolve(__dirname, '..');
const has = (f) => fs.existsSync(path.join(ROOT, f));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const data = P.load();
const slugs = new Set(data.stories.map((s) => s.slug));

test('stories: the pages on disk are the generated ones', () => {
  const old = [...files()].filter(([f, html]) => !has(f) || read(f) !== html).map(([f]) => f);
  assert.deepStrictEqual(old, [], 'run npm run gen-stories');
});

test('stories: each one is complete', () => {
  const demos = read('src/story-demos.js') + read('src/story-demos-2.js');
  assert.equal(slugs.size, data.stories.length);
  for (const s of data.stories) {
    assert.ok(s.sources.length >= 1 && s.sources.some(([, url]) => url) && s.sources.every(([name, url]) => name && (url === undefined || /^https:\/\//.test(url))), `${s.slug}: sources`);  // a source without a link is only named
    assert.match(s.date, /^\d{4}-\d\d-\d\d$/, s.slug);
    assert.match(s.sea, /^#[0-9A-Fa-f]{6}$/, s.slug);
    assert.ok(s.seo.length <= 65 && s.desc.length >= 120 && s.desc.length <= 166, `${s.slug}: title ${s.seo.length}, description ${s.desc.length}`);
    assert.ok(s.next.length === 3 && s.next.every((x) => slugs.has(x) && x !== s.slug), `${s.slug}: next`);
    assert.ok(demos.includes(`D.${s.demo.id} = `), `${s.slug}: demo ${s.demo.id}`);
    assert.ok(s.demo.off, `${s.slug}: text for readers without JavaScript`);
    for (const f of [`src/assets/stories/${s.slug}.webp`, `src/assets/stories/${s.slug}-640.webp`, `src/assets/og/stories/${s.slug}.jpg`]) assert.ok(has(f), f);
  }
  for (const f of ['home', 'stories', 'daily', 'password']) assert.ok(has(`src/assets/og/stories/${f}.jpg`), f);
});

test('stories: the paragraph as long as the Slammer worm has 376 characters', () => {
  const html = read('stories/sql-slammer/index.html');
  assert.equal(html.match(/<span data-376>([\s\S]*?)<\/span>/)[1].replace(/&[a-z]+;/g, 'x').length, 376);
});

test('daily five: the same six events for everybody, far enough apart, and every event gets its turn', () => {
  const events = P.events(data);
  const seen = new Set();
  for (let day = 0; day < 400; day++) {
    const a = daily.pick(events, day);
    assert.deepStrictEqual(a, daily.pick(events, day));
    assert.equal(new Set(a.map((e) => e.name || e.n)).size, 6, `day ${day}`);
    a.forEach((e) => seen.add(e.name || e.n));
  }
  assert.equal(seen.size, events.length);
});

test('password test: weak passwords fall at once, long phrases last, nothing is sent', () => {
  const rows = P.exampleRows(['P@ssw0rd!', 'Summer2026', 'lamp river cactus monday violin']);
  assert.match(String(rows[0].bad), /second/);
  assert.match(String(rows[1].bad), /second/);
  assert.match(String(rows[2].bad), /year/);
  assert.doesNotMatch(read('src/password-score.js'), /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/);
  assert.ok(pw);
});

test('how long: every time has a story and a source, bars are in order, pictures exist', () => {
  const H = require('../scripts/lib/how-long.js');
  const d = H.load();
  const html = read('how-long/index.html');
  for (const list of [d.broke, d.over]) {
    list.forEach((r, i) => {
      assert.ok(slugs.has(r.slug), r.slug);
      assert.match(r.source, /^https:\/\//, r.slug);
      assert.ok(html.includes(r.source) && html.includes(r.time), r.slug);
      assert.ok(H.at(r.seconds) > 0 && H.at(r.seconds) <= 100, r.slug);
      assert.ok(!i || list[i - 1].seconds <= r.seconds, `${r.slug}: shortest first`);
    });
  }
  for (const f of ['src/assets/how-long/how-long-chart.png', 'src/assets/og/stories/how-long.jpg']) assert.ok(has(f), f);
});
