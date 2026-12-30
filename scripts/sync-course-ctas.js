#!/usr/bin/env node
/**
 * scripts/sync-course-ctas.js — writes the course pages (learning/<id>/index.html) and the course
 * list (learning/index.html) around the hand-kept lessons.
 *
 * The lessons live in the page itself, between <!-- course:start --> and <!-- course:end -->. Edit
 * them there. Everything else is rebuilt from data on each run:
 *   title, exam facts, status notice, robots tag   data/exams.json (through data/courses.json: exam, index)
 *   table of contents                              the <h2> headings of the lessons
 *   up to 3 practice questions per module          the question bank of the exam, between the
 *                                                  <!-- practice:N:start/end --> markers
 * The video block (cq-videos markers) belongs to gen-video-sections.js and is kept as it is.
 * Running it twice changes nothing.
 *
 *   node scripts/sync-course-ctas.js            write
 *   node scripts/sync-course-ctas.js --check    write nothing, exit 1 if a page would change
 */
const fs = require('fs');
const path = require('path');
const C = require('./lib/chrome.js');
const R = require('./lib/exam-rules.js');
const G = require('./gen-exam-pages.js');

const ROOT = path.resolve(__dirname, '..');
const { esc } = C;
const VIDEO_PAGES = /const PAGES = \{([\s\S]*?)\n\};/.exec(fs.readFileSync(path.join(__dirname, 'gen-video-sections.js'), 'utf8'))[1];
const wantsVideos = (id) => VIDEO_PAGES.includes(`'${id}':`);

function between(html, name) {
  const a = `<!-- ${name}:start -->`, b = `<!-- ${name}:end -->`;
  const i = html.indexOf(a), j = html.indexOf(b, i);
  return i < 0 || j < 0 ? null : html.slice(i + a.length, j);
}

/* ── Practice questions: each question goes to the module whose words it matches best ── */
const STOP = new Set('the and for with from that this which what when your you are how not have has into use using used can does must needs need only one two all any its their will should would who where why azure aws google cloud cisco microsoft amazon exam question service services company team wants following most best domain key new application applications data each server user users'.split(' '));
const plain = (h) => h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ');
const words = (s) => (s.toLowerCase().match(/[a-z0-9][a-z0-9+.]*[a-z0-9+]/g) || []).filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w)).map((w) => (w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/s$/, '') : w));

function assign(modules, pack, rec) {
  const checked = new Map(R.printable(rec, pack.bank).map((s) => [s.q.id, s]));
  const qs = pack.bank.filter((q) => !R.giveaway(q) && q.explanation);
  const bags = qs.map((q) => new Set(words([q.question, (q.tags || []).join(' '), ...R.correctSet(q).map((i) => q.options[i])].join(' '))));
  const df = new Map();
  for (const b of bags) for (const w of b) df.set(w, (df.get(w) || 0) + 1);
  const profile = modules.map((m) => {
    const head = new Set(words([m.title, m.topics, ...m.lessons].join(' ')));
    return { head, body: new Set(words(m.text)) };
  });
  // A word that is in every module says nothing about which one fits.
  const inModules = (w) => profile.filter((p) => p.body.has(w) || p.head.has(w)).length;
  const out = modules.map(() => []);
  qs.forEach((q, i) => {
    let best = -1, top = 0;
    profile.forEach((p, k) => {
      let s = 0;
      for (const w of bags[i]) {
        const rare = Math.log(1 + qs.length / df.get(w)) * Math.log(1 + modules.length / Math.max(1, inModules(w)));
        if (p.head.has(w)) s += 3 * rare; else if (p.body.has(w)) s += 0.5 * rare;
      }
      if (s > top) { top = s; best = k; }
    });
    const heads = best < 0 ? 0 : [...bags[i]].filter((w) => profile[best].head.has(w)).length;
    if (heads > 0) out[best].push({ s: checked.get(q.id) || { q }, score: top * (checked.has(q.id) ? 1.5 : 1), i });
  });
  return out.map((l) => l.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, 3).map((x) => x.s));
}

function parseModules(body) {
  return [...body.matchAll(/<section class="module" id="module-(\d+)"(?: data-topics="([^"]*)")?>([\s\S]*?)<\/section>/g)].map((m) => {
    const html = m[3].replace(/<!-- practice:\d+:start -->[\s\S]*?<!-- practice:\d+:end -->/, '');
    return {
      n: Number(m[1]), topics: m[2] || '',
      title: plain((/<h2>([\s\S]*?)<\/h2>/.exec(html) || ['', ''])[1]),
      lessons: [...html.matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map((x) => plain(x[1])),
      text: plain(html),
    };
  });
}

function notice(rec, status, m) {
  const src = rec.status_source && rec.status_source.url ? ` <a href="${esc(rec.status_source.url)}" rel="noopener">Source</a>` : '';
  if (status === 'retired') {
    return `This exam is over${rec.last_day ? `: the last day was ${G.time(rec.last_day)}` : ''}. ${rec.replaced_by ? `It was replaced by ${G.replacement(rec.replaced_by, m)}.` : 'We have not recorded a replacement.'} The course stays online for reference.${src}`;
  }
  const parts = [];
  const next = rec.next_version;
  if (rec.last_day && next && next.version) parts.push(`The last day for ${esc(rec.version || 'this version')} is ${G.time(rec.last_day)}. The next version is ${esc(next.version)}${next.starts_on ? `, ${next.starts_on <= m.today ? 'which started on' : 'from'} ${G.time(next.starts_on)}` : ''}. We have not compared the lessons with it.`);
  else if (rec.last_day) parts.push(`The last day to take this exam is ${G.time(rec.last_day)}.${rec.replaced_by ? ` It is replaced by ${G.replacement(rec.replaced_by, m)}.` : ''}`);
  if (rec.bank_version && rec.bank_version !== rec.version) parts.push(`The version you can book is ${esc(rec.version)}. The practice questions were written for ${esc(rec.bank_version)}, and we have not compared the lessons with ${esc(rec.version)} yet.`);
  return parts.length ? parts.join(' ') + (rec.last_day ? src : '') : '';
}

function coursePage(c, m, current) {
  const rec = m.bySlug.get(c.exam);
  if (!rec) throw new Error(`data/courses.json: ${c.id} has exam "${c.exam}", which is not in data/exams.json`);
  const pack = m.byPack.get(rec.pack_id);
  const status = R.effectiveStatus(rec, m.today);
  let body = between(current, 'course');
  if (body == null) throw new Error(`learning/${c.id}/index.html has no course markers`);
  const modules = parseModules(body);
  const picked = pack ? assign(modules, pack, rec) : modules.map(() => []);
  let count = 0;
  modules.forEach((mod, k) => {
    const list = picked[k];
    count += list.length;
    const html = list.length ? `
<h3 class="practice">Practice questions</h3>
${list.map((s, i) => G.questionBlock(s, i + 1, { tag: 'h4' })).join('\n')}
` : '';
    body = body.replace(new RegExp(`<!-- practice:${mod.n}:start -->[\\s\\S]*?<!-- practice:${mod.n}:end -->`), () => `<!-- practice:${mod.n}:start -->${html}<!-- practice:${mod.n}:end -->`);
  });
  const lessons = modules.reduce((n, x) => n + x.lessons.length, 0);
  const toc = [...body.matchAll(/<section(?: class="module")? id="([^"]+)"[^>]*>\s*<h2>([\s\S]*?)<\/h2>/g)].map((x) => `          <li><a href="#${x[1]}">${x[2].replace(/^\d+\. /, '')}</a></li>`);
  const mods = toc.slice(0, modules.length), more = toc.slice(modules.length);
  const name = G.title(rec);
  const url = `/learning/${c.id}/`;
  const examUrl = rec.exam_page ? `/exams/${rec.slug}/` : null;
  const note = notice(rec, status, m);
  const checked = G.lastChecked(rec);
  const videos = between(current, 'cq-videos');
  const videoBlock = wantsVideos(c.id) ? `<!-- cq-videos:start -->${videos || ''}<!-- cq-videos:end -->\n` : '';
  const main = `    <div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/learning/">Courses</a> / ${esc(rec.name)}</nav>
      <h1>${G.codes(name)} course</h1>
      <p class="lede">Free, no signup. ${G.plural(modules.length, 'module')}, ${G.plural(lessons, 'lesson')}${count ? ` and ${G.plural(count, 'practice question')} with answers` : ''}.</p>
${note ? `      <p class="notice">${note}</p>\n` : ''}      <p class="actions">${examUrl ? `<a class="btn" href="${examUrl}">${esc(rec.code && rec.code.length < 9 ? rec.code : 'Exam')} practice questions</a> ` : ''}${pack ? `<a class="btn${examUrl ? ' btn-2' : ''}" href="${G.practiceUrl(pack.id, 'quick')}">Start a quick quiz</a>` : ''}</p>
    </div>
    <div class="wrap exam-cols course">
      <aside class="exam-side" aria-label="Exam facts">
${G.factsTable(rec, status)}
${checked ? `        <p class="muted">Last checked ${G.time(checked)}.</p>\n` : ''}${pack && pack.pathId ? `        <p><a href="/path.html?pack=${pack.pathId}">Study step by step</a></p>\n` : ''}      </aside>
      <div class="exam-main">
      <nav class="toc" aria-labelledby="h-toc">
        <h2 id="h-toc">In this course</h2>
        <ol>
${mods.join('\n')}
        </ol>
${more.length ? `        <ul>\n${more.join('\n')}\n        </ul>\n` : ''}      </nav>
<!-- course:start -->${body}<!-- course:end -->
${videoBlock}      <section aria-labelledby="h-next">
        <h2 id="h-next">Practise what you read</h2>
        <ul class="prose-list">
${[examUrl && `<a href="${examUrl}">${G.codes(name)} practice questions with sources</a>`, pack && `<a href="${G.practiceUrl(pack.id, 'full')}">Take a full practice exam</a>`, '<a href="/learning/">See all courses</a>'].filter(Boolean).map((x) => `          <li>${x}</li>`).join('\n')}
        </ul>
      </section>
      </div>
    </div>`;
  return {
    status, modules: modules.length, lessons, count, rec,
    html: C.page({
      urlPath: url,
      title: `${name} course, free | Zero Day Stories`,
      description: `Free ${name} course: ${modules.length} modules and ${lessons} lessons${count ? `, with ${count} practice questions and explained answers` : ''}. No signup.`,
      index: c.index !== false && status !== 'retired',
      main,
      ld: [G.breadcrumb([['Home', '/'], ['Courses', '/learning/'], [rec.name, url]])],
      head: `  <link rel="stylesheet" href="/learning/course-modules.css?v=${C.VERSION}" />\n`,
      scripts: `  <script src="/src/exam.js?v=${C.VERSION}" defer></script>\n`,
    }),
  };
}

function hub(list, m) {
  const row = ({ c, p }) => `            <tr><th scope="row"><a href="/learning/${c.id}/">${G.codes(G.title(p.rec))}</a></th><td data-l="Exam"><span class="st st-${p.status}">${G.STATUS[p.status]}</span>${p.rec.last_day ? ` <span class="nowrap">${p.status === 'retired' ? 'since' : 'until'} ${G.time(p.rec.last_day)}</span>` : ''}</td><td data-l="Modules" class="n">${p.modules}</td><td data-l="Lessons" class="n">${p.lessons}</td></tr>`;
  const table = (rows, caption) => `      <table class="list list-exams">
          <caption>${caption}</caption>
          <thead><tr><th scope="col">Course</th><th scope="col">Exam</th><th scope="col" class="n">Modules</th><th scope="col" class="n">Lessons</th></tr></thead>
          <tbody>
${rows.map(row).join('\n')}
          </tbody>
        </table>`;
  const by = (a, b) => (a.p.rec.vendor + G.title(a.p.rec) < b.p.rec.vendor + G.title(b.p.rec) ? -1 : 1);
  const cur = list.filter((x) => x.c.index !== false && x.p.status !== 'retired').sort(by);
  const old = list.filter((x) => !cur.includes(x)).sort(by);
  return C.page({
    urlPath: '/learning/',
    title: 'Free IT certification courses | Zero Day Stories',
    description: `${cur.length} free courses for IT exams you can still book, from CCNA and Security+ to AWS, Azure and Kubernetes. Lessons, examples and practice questions, no signup.`,
    main: `    <div class="wrap">
      <h1>Free courses</h1>
      <p class="lede">Read the lessons, then answer the practice questions of each module. No signup.</p>
${table(cur, 'Courses for exams you can book')}
${old.length ? `      <h2>Older exams</h2>
      <p>These exams are over or about to end. The lessons stay online for reference.</p>
${table(old, 'Courses for older exams')}` : ''}
      <p class="actions">Not sure where to start? <a href="/career-quiz/">Find your first exam</a> or <a href="/study-planner/">plan your study time</a>.</p>
    </div>`,
    ld: [G.breadcrumb([['Home', '/'], ['Courses', '/learning/']])],
  });
}

/** Every generated page as { "relative/path": html }. Writes nothing. */
function build() {
  const m = G.loadModel();
  const { courses } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/courses.json'), 'utf8'));
  const files = {};
  const list = courses.map((c) => {
    const rel = `learning/${c.id}/index.html`;
    const p = coursePage(c, m, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    files[rel] = p.html;
    return { c, p };
  });
  files['learning/index.html'] = hub(list, m);
  return { files, list, model: m };
}

function main() {
  const check = process.argv.includes('--check');
  const { files, list } = build();
  const changed = Object.entries(files).filter(([rel, html]) => fs.readFileSync(path.join(ROOT, rel), 'utf8') !== html);
  if (!check) for (const [rel, html] of changed) fs.writeFileSync(path.join(ROOT, rel), html);
  console.log(`sync-course-ctas: ${Object.keys(files).length} pages, ${changed.length} ${check ? 'out of date' : 'written'}`);
  if (process.argv.includes('-v')) for (const { c, p } of list) console.log(`  ${c.id}: ${p.status}, ${p.modules} modules, ${p.lessons} lessons, ${p.count} questions`);
  if (check && changed.length) process.exit(1);
}

module.exports = { build };
if (require.main === module) main();
