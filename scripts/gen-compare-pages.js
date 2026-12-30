#!/usr/bin/env node
/**
 * scripts/gen-compare-pages.js — builds /compare/ and every /compare/<slug>/ page.
 *
 *   node scripts/gen-compare-pages.js      (npm run gen-compare)
 *
 * Text: data/comparisons/<slug>.json (see _schema.md there). Every fact (status, dates, price,
 * length, passing score) comes from data/exams.json with its source link, never from the text.
 * A page is noindex when its file says "index": false or when one of its exams is over; it then
 * carries a notice with the dates. The ExamTopics and Boson pages are written in this script.
 * After a run: npm run gen-sitemap.
 */
const fs = require('fs');
const path = require('path');
const { page, esc } = require('./lib/chrome.js');
const { loadModel, title } = require('./gen-exam-pages.js');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'data/comparisons');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const time = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `<time datetime="${iso}">${d} ${MONTHS[m - 1]} ${y}</time>`; };
const STATUS = { live: 'Live', changing: 'Changing', retired: 'Over', unknown: 'Not confirmed' };
const NONE = '<span class="muted">Not confirmed yet</span>';

const HEAD = `  <style>
    .cmp { table-layout: fixed; margin: 16px 0 8px; }
    .cmp tbody th { width: 22%; }
    .cmp thead th:first-child { width: 22%; }
    .cmp td { overflow-wrap: break-word; }
    .cmp .src { font-size: 15px; }
    .picks { max-width: 760px; margin: 0; padding: 0; list-style: none; }
    .picks li { padding: 18px 0; border-top: 1px solid var(--cq-rule); }
    .picks li:first-child { border-top: 0; }
    .picks span { display: block; }
    .cq-light .wrap > .cmp-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 14px; max-width: none; margin: 0; padding: 0; list-style: none; }
    .cmp-list li { position: relative; padding: 20px 24px; border: 1px solid var(--cq-rule); border-radius: 16px; line-height: 1.4; transition: border-color .15s, box-shadow .2s; }
    .cmp-list li:hover { border-color: var(--cq-edge); box-shadow: var(--lift-2); }
    .cmp-list a { font-weight: 600; letter-spacing: -0.01em; }
    .cmp-list a::after { content: ''; position: absolute; inset: 0; border-radius: 16px; }
    @media (max-width: 760px) {
      .cmp, .cmp caption, .cmp tbody, .cmp tr, .cmp td, .cmp tbody th { display: block; width: auto; }
      .cmp thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .cmp caption { padding: 16px 18px; }
      .cmp tbody th { padding: 12px 18px; background: var(--cq-form); }
      .cmp td::before { content: attr(data-l); display: block; color: var(--cq-pencil); font-size: 15px; }
    }
  </style>
`;

/** One sentence about dates, or '' when nothing is known. */
function dates(pack, today) {
  const r = pack.rec;
  if (!r) return '';
  const out = [];
  if (pack.status === 'retired') out.push(r.last_day ? `Over since ${time(r.last_day)}.` : 'Over, end date not confirmed.');
  else if (r.last_day) out.push(`Last day ${time(r.last_day)}.`);
  const n = r.next_version;
  if (n) out.push(typeof n === 'object' ? `${esc(n.version || n.name || 'New version')}${n.starts_on ? ` ${n.starts_on <= today ? 'started' : 'starts'} ${time(n.starts_on)}` : ' announced'}.` : `Next: ${esc(n)}.`);
  if (r.replaced_by) out.push(`Replaced by ${esc(typeof r.replaced_by === 'object' ? r.replaced_by.name || r.replaced_by.code : r.replaced_by)}.`);
  const s = r.status_source || {};
  if (out.length && !s.official) out.push('Reported by another site, not confirmed by the vendor.');
  return out.join(' ');
}

const examUrl = (p) => (p.exam && p.exam.indexable ? p.exam.url : `/train.html?pack=${encodeURIComponent(p.id)}&amp;mode=quick`);
const name = (p) => (p.rec ? title(p.rec) : p.name);
const short = (p) => (p.rec && p.rec.code && p.id !== 'ccna' ? p.rec.code : name(p).replace(/^.*\(([^)]+)\)$/, '$1'));

function factCell(p, key) {
  const f = ((p.rec && p.rec.facts) || []).find((x) => x.key === key && x.value && x.source_url && x.checked_on);
  return f ? `${esc(f.value)} <a class="src" href="${esc(f.source_url)}" rel="noopener">source</a>` : NONE;
}

function comparePage(c, m) {
  const packs = c.certs.map((x) => {
    const p = m.byPack.get(x.id);
    if (!p) throw new Error(`${c.slug}: "${x.id}" is not an available pack in data/index.json`);
    return { ...p, bestFor: x.bestFor };
  });
  const over = packs.filter((p) => p.status === 'retired');
  const index = c.index !== false && !over.length;
  const url = `/compare/${c.slug}/`;
  const td = (p, html) => `<td data-l="${esc(name(p))}">${html}</td>`;
  const row = (label, fn) => `          <tr><th scope="row">${label}</th>${packs.map((p) => td(p, fn(p))).join('')}</tr>`;
  const rows = [
    row('Status', (p) => {
      const s = (p.rec && p.rec.status_source) || {};
      const d = dates(p, m.today).replace(/^Over since/, 'Since').replace(/^Over, end/, 'End');
      return `<span class="st st-${p.status}">${STATUS[p.status]}</span>${d ? ` ${d}` : ''}${s.url ? ` <a class="src" href="${esc(s.url)}" rel="noopener">source</a>` : ''}`;
    }),
    row('Best for', (p) => esc(p.bestFor)),
    row('Questions', (p) => factCell(p, 'questions')),
    row('Time', (p) => factCell(p, 'time')),
    row('Price', (p) => factCell(p, 'price')),
    row('Passing score', (p) => factCell(p, 'passing_score')),
    row('Largest domain', (p) => {
      const ds = ((p.rec && p.rec.domains) || []).filter((d) => d.weight).map((d) => [d, Math.max(...(String(d.weight).match(/[\d.]+/g) || ['0']).map(Number))]);
      if (!ds.length) return NONE;
      const top = Math.max(...ds.map((d) => d[1]));
      const src = p.rec.domains_source;
      return `${ds.filter((d) => d[1] === top).map(([d]) => `${esc(d.name)} (${esc(d.weight)})`).join('<br>')}${src ? ` <a class="src" href="${esc(src)}" rel="noopener">source</a>` : ''}`;
    }),
    row('Practice', (p) => `<a href="${examUrl(p)}">${p.count} questions</a>${p.status === 'retired' ? ', written for the old exam' : ''}`),
  ];
  const noticePacks = packs.filter((p) => p.status === 'retired' || (!index && p.status === 'changing' && p.rec.last_day));
  const notice = noticePacks.length ? `
      <div class="notice">
        <p><strong>${over.length ? 'Not every exam on this page can still be booked.' : 'One of these exams is ending.'}</strong></p>
${noticePacks.map((p) => `        <p>${esc(name(p))}: ${dates(p, m.today)}</p>`).join('\n')}
        <p><a href="/exam-changes/">See all exam dates</a></p>
      </div>` : '';
  const winner = (id) => { const p = packs.find((x) => x.id === id); return p ? `<strong>${esc(name(p))}.</strong> ` : ''; };
  const main = `    <div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/compare/">Compare</a></nav>
      <h1>${esc(c.title)}</h1>
      <p class="lede">${esc(c.lede)}</p>${notice}
      <h2>Side by side</h2>
      <table class="list cmp">
        <caption>Exam facts, checked on ${time(m.today)}</caption>
        <thead><tr><td></td>${packs.map((p) => `<th scope="col">${esc(name(p))}</th>`).join('')}</tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
      <h2>What is different</h2>
      <ul class="prose-list">
${c.differences.map((d) => `        <li>${esc(d)}</li>`).join('\n')}
      </ul>
      <h2>Our suggestion</h2>
      <ul class="picks">
${c.picks.map((v) => `        <li><span class="muted">${esc(v.profile)}</span><span>${winner(v.winner)}${esc(v.why)}</span></li>`).join('\n')}
      </ul>
      <h2>Try some questions</h2>
      <p>The practice tests are free and need no account.</p>
      <p>${packs.map((p, i) => `<a class="btn${i ? ' btn-2' : ''}" href="/train.html?pack=${encodeURIComponent(p.id)}&amp;mode=quick">Practise ${esc(short(p))}</a>`).join('')}</p>
${c.sources ? `      <p class="muted">Experience rules: ${c.sources.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a>`).join(', ')}.</p>\n` : ''}      <p class="muted">Last reviewed ${time(c.lastReviewed)}. <a href="/career-quiz/">Not sure which exam comes first?</a></p>
    </div>`;
  const desc = c.lede.length <= 158 ? c.lede : `${c.lede.slice(0, 157).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '')}…`;
  return { url, index, title: c.title, html: page({ urlPath: url, title: `${c.title} | Zero Day Stories`, description: desc, index, main, head: HEAD, ld: [crumbs(c.title, url)] }) };
}

const crumbs = (t, url) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'], ['Compare', '/compare/'], [t, url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `https://zerodaystories.com${u}` })),
});

/** The two pages about other practice sites. Only what a reader can check is said about them. */
function altPages(m) {
  const open = m.exams.filter((e) => e.indexable).length;
  const total = m.packs.reduce((n, p) => n + p.count, 0).toLocaleString('en-US');
  const ours = `      <h2>What Zero Day Stories offers</h2>
      <ul class="prose-list">
        <li>Free practice tests with an explanation for each question. No account needed.</li>
        <li>${m.packs.length} question banks with ${total} questions in total. Some banks cover exams that are over, and we say so.</li>
        <li>${open} <a href="/certifications/">exam pages</a>. On exam pages, each question links to the official documentation it was checked against.</li>
        <li>A page with <a href="/exam-changes/">exam changes and last dates</a>, each with its source.</li>
      </ul>`;
  const check = `      <h2>How to judge any practice site</h2>
      <ul class="prose-list">
        <li>Does it explain why the right answer is right and the others are wrong?</li>
        <li>Does it link to the vendor documentation, so you can check?</li>
        <li>Does it say which version of the exam the questions were written for?</li>
        <li>Does it promise the real exam questions? Vendors forbid sharing them, and using them can cost you the certification.</li>
      </ul>`;
  const mk = (slug, t, desc, body) => {
    const url = `/compare/${slug}/`;
    const main = `    <div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/compare/">Compare</a></nav>
      <h1>${esc(t)}</h1>
${body}
      <p><a class="btn" href="/certifications/">Find your exam</a></p>
      <p class="muted">Last reviewed ${time('2026-12-22')}. We earn nothing from the sites named here.</p>
    </div>`;
    return { url, index: true, title: t, html: page({ urlPath: url, title: `${t} | Zero Day Stories`, description: desc, main, head: HEAD, ld: [crumbs(t, url)] }) };
  };
  return [
    mk('examtopics-alternative', 'A free alternative to ExamTopics', 'What Zero Day Stories offers if you are looking for an alternative to ExamTopics, what it lacks, and how to judge any practice site.',
      `      <p class="lede">ExamTopics lists material for a very large number of exams. Zero Day Stories covers fewer exams and links its exam-page questions to the official documentation. Here is how to tell which one you need.</p>
${ours}
      <h2>Where ExamTopics goes further</h2>
      <ul class="prose-list">
        <li>Its <a href="https://www.examtopics.com/" rel="noopener nofollow">list of vendors and exams</a> is much longer than ours. If your exam is not in <a href="/certifications/">our list</a>, look elsewhere.</li>
      </ul>
${check}`),
    mk('boson-alternatives', 'Free alternatives to Boson practice exams', 'Free ways to practise before you pay for Boson ExSim-Max, what Zero Day Stories offers and what it lacks, and how to judge any practice site.',
      `      <p class="lede">Boson sells practice exams called ExSim-Max and a network simulator called NetSim. If you want to practise for free first, this is what you can use and what you will miss.</p>
${ours}
      <h2>What you will not find here</h2>
      <ul class="prose-list">
        <li>A network simulator. <a href="https://www.boson.com/" rel="noopener nofollow">Boson sells one</a>. Cisco also has <a href="https://www.netacad.com/cisco-packet-tracer" rel="noopener">Packet Tracer</a>.</li>
        <li>Practical tasks like the ones in some CompTIA, Cisco and Kubernetes exams. Our questions are multiple choice.</li>
      </ul>
      <h2>Free material from the vendors</h2>
      <ul class="prose-list">
        <li>Microsoft has free <a href="https://learn.microsoft.com/en-us/credentials/certifications/practice-assessments-for-microsoft-certifications" rel="noopener">practice assessments</a>.</li>
        <li>AWS publishes free practice question sets on <a href="https://skillbuilder.aws/" rel="noopener">AWS Skill Builder</a>.</li>
      </ul>
${check}`),
  ];
}

function hub(pages, alts) {
  const url = '/compare/';
  const li = (p) => `        <li><a href="${p.url}">${esc(p.title)}</a></li>`;
  const live = pages.filter((p) => p.index).sort((a, b) => a.title.localeCompare(b.title));
  const old = pages.filter((p) => !p.index).sort((a, b) => a.title.localeCompare(b.title));
  const main = `    <div class="wrap">
      <h1>Compare exams</h1>
      <p class="lede">Two or three exams side by side: who they are for, what they cost, how long they take and whether you can still book them.</p>
      <h2>Exams you can book</h2>
      <ul class="cmp-list">
${live.map(li).join('\n')}
      </ul>
      <h2>Comparisons with an exam that is over or ending</h2>
      <ul class="cmp-list">
${old.map(li).join('\n')}
      </ul>
      <h2>Other practice sites</h2>
      <ul class="cmp-list">
${alts.map(li).join('\n')}
      </ul>
      <p style="margin-top:32px"><a class="btn" href="/career-quiz/">Which exam first?</a></p>
    </div>`;
  return { url, index: true, html: page({ urlPath: url, title: 'Compare IT certification exams | Zero Day Stories', description: 'IT certification exams side by side: who they are for, price, length, passing score and last dates, each with its source.', main, head: HEAD }) };
}

function build() {
  const m = loadModel();
  const list = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')));
  const pages = list.map((c) => comparePage(c, m));
  const alts = altPages(m);
  return [hub(pages, alts), ...pages, ...alts];
}

function main() {
  const out = build();
  for (const p of out) {
    const f = path.join(ROOT, p.url, 'index.html');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, p.html);
  }
  console.log(`gen-compare-pages: ${out.length} pages, ${out.filter((p) => p.index).length} indexable`);
}

module.exports = { build };
if (require.main === module) main();
