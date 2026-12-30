#!/usr/bin/env node
/**
 * scripts/gen-career-pages.js — builds /careers/, the roadmaps and the interview pages.
 *
 *   node scripts/gen-career-pages.js      (npm run gen-careers)
 *
 * Text: data/careers.json (roadmaps) and data/careers-interview.json (questions and answers).
 * Exam names, status and dates come from data/exams.json. An interview page is noindex when its
 * exam is over or its file says "index": false. No salary, pass rate or market figure without a
 * linked source. After a run: npm run gen-sitemap.
 */
const fs = require('fs');
const path = require('path');
const { page, esc } = require('./lib/chrome.js');
const { loadModel, title } = require('./gen-exam-pages.js');

const ROOT = path.resolve(__dirname, '..');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const time = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `<time datetime="${iso}">${d} ${MONTHS[m - 1]} ${y}</time>`; };
const STATUS = { live: 'Live', changing: 'Changing', retired: 'Over', unknown: 'Not confirmed' };
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

const HEAD = `  <style>
    .steps { max-width: 760px; margin: 0; padding: 0; list-style: none; counter-reset: s; }
    .steps > li { counter-increment: s; position: relative; padding: 0 0 32px 64px; }
    .steps > li:not(:last-child)::after { content: ''; position: absolute; left: 19px; top: 44px; bottom: 4px; width: 2px; background: var(--cq-rule); }
    .steps > li::before { content: counter(s); position: absolute; left: 0; top: 0; width: 40px; height: 40px; border-radius: 50%; background: var(--cq-deep); color: #FFFFFF; font-weight: 600; line-height: 40px; text-align: center; }
    .steps h3 { margin: 0 0 6px; padding-top: 6px; font-size: 21px; line-height: 1.35; }
    .steps p { margin: 0 0 6px; }
    .cq-light .wrap > .links { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 14px; max-width: none; margin: 0; padding: 0; list-style: none; }
    .links li { position: relative; padding: 22px 24px; border: 1px solid var(--cq-rule); border-radius: 16px; transition: border-color .15s, box-shadow .2s; }
    .links li:hover { border-color: var(--cq-edge); box-shadow: var(--lift-2); }
    .links a { font-size: 18px; font-weight: 600; letter-spacing: -0.015em; }
    .links a::after { content: ''; position: absolute; inset: 0; border-radius: 16px; }
    .links span { display: block; margin-top: 4px; color: var(--cq-pencil); font-size: 15px; }
    .qa { max-width: 760px; }
    .qa h3 { margin: 40px 0 10px; font-size: 21px; line-height: 1.35; }
    .qa p, .qa ul, .qa ol { margin: 0 0 12px; }
    .qa li { margin: 0 0 8px; }
    .qa code { overflow-wrap: anywhere; }
    .qa pre { overflow-x: auto; padding: 16px 20px; background: var(--cq-form); }
  </style>
`;

const name = (p) => (p.rec ? title(p.rec) : p.name);
const examUrl = (p) => (p.exam && p.exam.indexable ? p.exam.url : `/train.html?pack=${encodeURIComponent(p.id)}&amp;mode=quick`);
const crumb = (trail) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'], ['Careers', '/careers/'], ...trail].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `https://zerodaystories.com${u}` })),
});
const CRUMBS = '      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/careers/">Careers</a></nav>';
const bullets = (xs) => `      <ul class="prose-list">\n${xs.map((x) => `        <li>${esc(x)}</li>`).join('\n')}\n      </ul>`;

/** "Live", or "Changing. Last day 2 February 2027." with the source of the status. */
function status(p) {
  const r = p.rec || {};
  const s = r.status_source || {};
  const d = r.last_day ? ` Last day ${time(r.last_day)}.` : '';
  const u = d && !s.official ? ' Not confirmed by the vendor.' : '';
  return `<span class="st st-${p.status}">${STATUS[p.status]}</span>${d}${u}${s.url ? ` <a class="src" href="${esc(s.url)}" rel="noopener">source</a>` : ''}`;
}

function roadmap(r, all, m, reviewed) {
  const url = `/careers/${r.slug}/`;
  const step = (s) => {
    if (!s.pack) return `        <li><h3><a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a></h3><p>${esc(s.why)}</p><p class="muted">We have no questions for this exam.</p></li>`;
    const p = m.byPack.get(s.pack);
    if (!p) throw new Error(`${r.slug}: "${s.pack}" is not an available pack`);
    if (p.status === 'retired') throw new Error(`${r.slug}: ${s.pack} is over, choose another exam in data/careers.json`);
    return `        <li><h3><a href="${examUrl(p)}">${esc(name(p))}</a></h3><p>${esc(s.why)}</p><p>${status(p)}</p></li>`;
  };
  const rel = r.related.map((x) => { const o = all.find((y) => y.slug === x); if (!o) throw new Error(`${r.slug}: related "${x}" unknown`); return o; });
  const main = `    <div class="wrap">
${CRUMBS}
      <h1>${esc(r.title)}</h1>
      <p class="lede">${esc(r.lede)}</p>
      <h2>The exams</h2>
      <ol class="steps">
${r.steps.map(step).join('\n')}
      </ol>
      <h2>What to build</h2>
      <p>An exam shows that you know the words. Small projects show that you can do the work.</p>
${bullets(r.build)}
      <h2>Good to know</h2>
${bullets(r.tips)}
      <h2>Related plans</h2>
      <ul class="links">
${rel.map((o) => `        <li><a href="/careers/${o.slug}/">${esc(o.title)}</a></li>`).join('\n')}
      </ul>
      <p class="muted">This order is our suggestion, not a rule. Last reviewed ${time(reviewed)}.</p>
    </div>`;
  return { url, index: true, html: page({ urlPath: url, title: `${r.title} | Zero Day Stories`, description: r.description, main, head: HEAD, ld: [crumb([[r.title, url]])] }) };
}

function interview(g, maps, m, reviewed) {
  const p = m.byPack.get(g.pack);
  if (!p) throw new Error(`${g.slug}: "${g.pack}" is not an available pack`);
  const over = p.status === 'retired';
  const index = g.index !== false && !over;
  const url = `/careers/${g.slug}/`;
  const t = `${g.name}: interview questions`;
  const map = maps.find((r) => r.slug === g.roadmap);
  const next = over && p.rec.replaced_by ? ` It is replaced by ${esc(p.rec.replaced_by)}.` : '';
  const notice = over ? `This exam is over${p.rec.last_day ? ` since ${time(p.rec.last_day)}` : ''}.${next} The answers below were written for people who had taken it.` : g.notice ? esc(g.notice) : '';
  const main = `    <div class="wrap">
${CRUMBS}
      <h1>${esc(t)}</h1>
      <p class="lede">${g.questions.length} questions on the topics of this exam, with short answers. Say your own answer aloud first, then compare.</p>
${notice ? `      <div class="notice"><p>${notice}</p></div>\n` : ''}      <div class="qa">
${g.questions.map((q, i) => `        <h3>${i + 1}. ${q.q}</h3>\n        ${q.a.join('\n        ')}`).join('\n')}
      </div>
      <h2>Practise the exam topics</h2>
      <p>${over ? 'The questions for this exam stay available, but they were written for the old version.' : 'The practice questions are free and need no account.'}</p>
      <p><a class="btn" href="${examUrl(p)}">${p.exam && p.exam.indexable ? 'See the exam page' : 'Practise now'}</a>${map ? `<a class="btn btn-2" href="/careers/${map.slug}/">See the career plan</a>` : ''}</p>
      <p class="muted">These are practice questions. They are not taken from real interviews. Last reviewed ${time(reviewed)}.</p>
    </div>`;
  const description = `${g.questions.length} practice questions with short answers for an interview on ${g.name} topics.`;
  return { url, index, name: g.name, html: page({ urlPath: url, title: `${t} | Zero Day Stories`, description, index, main, head: HEAD, ld: [crumb([[t, url]])] }) };
}

function salaries(reviewed) {
  const url = '/careers/cloud-cert-salary-trends-2026/';
  const t = 'Do cloud certifications raise your salary?';
  const main = `    <div class="wrap">
${CRUMBS}
      <h1>${t}</h1>
      <p class="lede">We cannot give you an honest number, so we took our old figures away.</p>
      <p>Most salary figures about certifications come from surveys of people who chose to answer. They mix countries, years of experience and jobs. They do not show that the certificate caused the difference.</p>
      <h2>What you can do instead</h2>
${bullets(['Read ten job adverts for the job you want, in your own city. Note the pay when it is given, and which exams are named.', 'Look at official statistics for the job, not for the certificate. Many countries publish pay by occupation.', 'Ask your employer whether a certificate changes your grade, and whether they pay for the exam.'])}
      <p><a class="btn" href="/careers/">See the career plans</a></p>
      <p class="muted">Last reviewed ${time(reviewed)}.</p>
    </div>`;
  return { url, index: false, html: page({ urlPath: url, title: `${t} | Zero Day Stories`, description: 'Why we do not publish salary figures for certifications, and how to find real ones for your job and city.', index: false, main, head: HEAD }) };
}

function hub(maps, ints) {
  const list = (g) => `      <ul class="links">
${maps.filter((r) => r.group === g).map((r) => `        <li><a href="/careers/${r.slug}/">${esc(r.title.replace(/: (which exams, in which order|what it is and which exams help)$/, ''))}</a><span>${esc(r.steps.length === 1 ? 'One exam' : `${r.steps.length} exams`)} and small projects to build</span></li>`).join('\n')}
      </ul>`;
  const main = `    <div class="wrap">
      <h1>Careers</h1>
      <p class="lede">Choose the job you want. Each plan names a few exams, says why they help, and what to build at home.</p>
      <p><a class="btn" href="/career-quiz/">Which exam first?</a><a class="btn btn-2" href="/compare/">Compare two exams</a></p>
      <h2>Plans by job</h2>
${list('job')}
      <h2>Changing direction</h2>
${list('change')}
      <h2>Prepare for an interview</h2>
      <p>Practice questions with short answers, by topic.</p>
      <ul class="links">
${ints.filter((i) => i.index).map((i) => `        <li><a href="${i.url}">${esc(i.name)}</a></li>`).join('\n')}
      </ul>
    </div>`;
  return { url: '/careers/', index: true, html: page({ urlPath: '/careers/', title: 'IT careers: which exams for which job | Zero Day Stories', description: 'Plans for IT jobs such as SOC analyst, cloud engineer and network engineer: which exams help, in which order, and what to build at home.', main, head: HEAD }) };
}

function build(m = loadModel()) {
  const c = read('data/careers.json');
  const g = read('data/careers-interview.json');
  const ints = g.guides.map((x) => interview(x, c.roadmaps, m, c.reviewed_on));
  return [hub(c.roadmaps, ints), ...c.roadmaps.map((r) => roadmap(r, c.roadmaps, m, c.reviewed_on)), ...ints, salaries(c.reviewed_on)];
}

module.exports = { build };
if (require.main === module) {
  const pages = build();
  for (const p of pages) {
    const f = path.join(ROOT, p.url, 'index.html');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, p.html);
  }
  console.log(`gen-career-pages: ${pages.length} pages, ${pages.filter((p) => p.index).length} may be indexed`);
}
