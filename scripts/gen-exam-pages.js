#!/usr/bin/env node
/**
 * scripts/gen-exam-pages.js — writes every page about exams from data:
 *   index.html                  the homepage (scripts/lib/home-page.js)
 *   about/ career-quiz/ study-planner/ cheatsheets/   (scripts/lib/tool-pages.js)
 *   exams/<slug>/index.html     one page per exam with real questions (data/exams.json, exam_page: true)
 *   exams/index.html            redirect stub to /certifications/
 *   exam-changes/index.html     every exam whose status was checked, on one timeline
 *   certifications/index.html   the exam list (every available pack)
 *   certifications/<brand>.html one page per vendor
 *   sitemap-exams.xml           /exams/ pages that pass the index rule, plus /exam-changes/
 *
 * Inputs: data/exams.json, data/index.json, data/free/*.json, data/paths/_index.json.
 * The output depends only on those files (never on the clock), so a second run changes nothing.
 * A missing value is printed as "Not confirmed yet"; nothing is guessed here.
 *
 *   node scripts/gen-exam-pages.js                       write into the repo
 *   node scripts/gen-exam-pages.js --data=x.json --out=dir   use other data, write elsewhere
 *   node scripts/gen-exam-pages.js --check               write nothing, exit 1 if a file would change
 *
 * Other scripts can require() this file for its helpers.
 */
const fs = require('fs');
const path = require('path');
const { VERSION, page, redirectStub, esc } = require('./lib/chrome.js');
const R = require('./lib/exam-rules.js');
const { homePage } = require('./lib/home-page.js');
const T = require('./lib/tool-pages.js');

const ROOT = path.resolve(__dirname, '..');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

// Vendor pages that stay in the index. Another vendor joins when one of its exam pages passes the rule.
const INDEXED_VENDORS = new Set(['cisco', 'aws', 'microsoft', 'comptia', 'linux-devops', 'fortinet', 'redhat', 'servicenow', 'google-cloud', 'splunk']);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const time = (iso) => `<time datetime="${iso}">${day(iso)}</time>`;
const num = (n) => Number(n).toLocaleString('en-US');
const plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
/** Question text is plain text; only backticks and line breaks carry meaning. */
const rich = (s) => esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
const label = (v) => (v == null || v === '' ? '' : typeof v === 'object' ? [v.name, v.code, v.version].filter(Boolean).join(' ') : String(v));

const STATUS = { live: 'Live', changing: 'Changing', retired: 'Over', unknown: 'Not confirmed' };

/* ── Model ───────────────────────────────────────────────────────────── */
function loadModel(opts = {}) {
  const data = readJson(opts.data || path.join(ROOT, 'data/exams.json'));
  const index = readJson(path.join(ROOT, 'data/index.json'));
  const paths = new Set(readJson(path.join(ROOT, 'data/paths/_index.json')).map((p) => p.packId));
  const today = data.checked_on;
  if (!R.ISO.test(today || '')) throw new Error('data/exams.json: checked_on must be YYYY-MM-DD');
  const recByPack = new Map(data.exams.filter((e) => e.pack_id).map((e) => [e.pack_id, e]));

  const packs = [];
  const vendors = [];
  for (const b of index.brands) {
    const v = { id: b.id, name: b.name, packs: [] };
    for (const p of b.packs || []) {
      if (p.available === false) continue;
      const bank = readJson(path.join(ROOT, 'data', p.file)).questions;
      const rec = recByPack.get(p.id) || null;
      const pathId = path.basename(p.file, '.json');
      const x = {
        id: p.id, name: p.name, vendor: b, bank, count: bank.length, rec,
        status: R.effectiveStatus(rec, today),
        pathId: paths.has(pathId) ? pathId : null,
      };
      v.packs.push(x); packs.push(x);
    }
    if (v.packs.length) vendors.push(v);
  }
  const byPack = new Map(packs.map((p) => [p.id, p]));

  const exams = data.exams.filter((e) => e.exam_page).map((rec) => {
    const pack = byPack.get(rec.pack_id);
    if (!pack) throw new Error(`data/exams.json: ${rec.slug} has pack_id "${rec.pack_id}", which is not an available pack in data/index.json`);
    const problems = R.indexProblems(rec, pack.bank, today);
    const e = { rec, pack, slug: rec.slug, url: `/exams/${rec.slug}/`, problems, indexable: problems.length === 0, status: pack.status };
    pack.exam = e;
    return e;
  });
  return { data, index, today, packs, vendors, byPack, exams, bySlug: new Map(data.exams.map((e) => [e.slug, e])) };
}

const title = (rec) => {
  const extra = rec.code && !rec.name.includes(rec.code) ? ` ${rec.code}` : '';
  return rec.name + extra;
};
/** Escaped text in which exam codes (SY0-701, 350-401) never break across lines. */
const codes = (s) => esc(s).replace(/\b(?=[A-Za-z0-9-]*\d)[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+\b/g, '<span class="nobr">$&</span>');
const packTitle = (p) => (p.rec ? title(p.rec) : p.name);
const practiceUrl = (id, mode) => `/train.html?pack=${encodeURIComponent(id)}&amp;mode=${mode}`;
const checkedOn = (rec) => (rec && rec.status_source && rec.status_source.checked_on) || null;

/** Link to whatever replaced an exam: a slug, a pack id, plain text or an object. */
function replacement(v, m) {
  if (v == null || v === '') return '';
  const key = typeof v === 'object' ? v.slug || v.pack_id : String(v);
  const rec = m.bySlug.get(key) || m.data.exams.find((e) => e.pack_id === key);
  if (rec) return rec.exam_page ? `<a href="/exams/${rec.slug}/">${codes(title(rec))}</a>` : codes(title(rec));
  return codes(label(v));
}

/* ── Version rail ────────────────────────────────────────────────────── */
function axis(today) {
  const y = Number(today.slice(0, 4));
  const from = Date.UTC(y - 1, 0, 1), to = Date.UTC(y + 2, 0, 1);
  const pos = (iso) => {
    const [Y, M, D] = iso.split('-').map(Number);
    return Math.max(0, Math.min(100, ((Date.UTC(Y, M - 1, D) - from) / (to - from)) * 100));
  };
  return { from, to, pos, years: [y - 1, y, y + 1] };
}
const pc = (n) => `${Number(n.toFixed(2))}%`;

/** The next version as { name, start } when the data gives one. */
function nextVersion(rec) {
  const v = rec.next_version;
  if (!v) return null;
  if (typeof v === 'object') return { name: v.version || v.name || v.code || 'Next version', start: v.starts_on || null };
  return { name: String(v), start: null };
}

function dateText(rec, status, today) {
  const src = rec.status_source || {};
  const soft = src.url && !src.official ? ' <span class="vr-soft">(reported, not confirmed by the vendor)</span>' : '';
  const next = nextVersion(rec);
  const parts = [];
  if (status === 'retired') parts.push(rec.last_day ? `Ended ${time(rec.last_day)}` : 'Over, end date not confirmed');
  else if (rec.last_day) parts.push(`Last day ${time(rec.last_day)}`);
  else if (status === 'live') parts.push('No last day found');
  else if (status === 'changing') parts.push('Last day not confirmed');
  else parts.push('Status not confirmed');
  if (next && status !== 'retired') parts.push(next.start ? `${codes(next.name)} ${next.start <= today ? 'started' : 'starts'} ${time(next.start)}` : `Next: ${codes(next.name)}`);
  return parts.join('. ') + soft;
}

function railRow(rec, status, m, ax, o) {
  const name = codes((o.names && o.names.get(rec.slug)) || title(rec));
  const href = o.link === false ? null : rec.exam_page ? `/exams/${rec.slug}/` : o.linkRetired ? `/exam-changes/#x-${rec.slug}` : null;
  const next = nextVersion(rec);
  const cur = esc(label(rec.version) || rec.code || '');
  const s = rec.starts_on ? ax.pos(rec.starts_on) : 0;
  const bars = [];
  const nowAt = ax.pos(m.today);
  // A label needs room: none on a bar shorter than a seventh of the axis (the dates are written beside it).
  // On a bar that starts before today, the label starts after the today line.
  const bar = (cls, from, to, text) => {
    const a = parseFloat(from), b = to === 'var(--now)' ? nowAt : parseFloat(to);
    const fits = text && b - a >= 14;
    const pad = fits && cls === 'vr-next' && a < nowAt ? ` style="padding-left:calc(${pc(((nowAt - a) * 100) / (b - a))} + 8px)"` : '';
    bars.push(`<span class="vr-bar ${cls}" style="--s:${from};--e:${to}">${fits ? `<span${pad}>${text}</span>` : ''}</span>`);
  };
  if (status === 'retired') {
    if (rec.last_day && ax.pos(rec.last_day) > 0) bar('vr-over', pc(s), pc(ax.pos(rec.last_day)), '');
  } else if (status === 'live' || status === 'changing') {
    if (rec.last_day) bar(`vr-${status}`, pc(s), pc(ax.pos(rec.last_day)), cur);
    else { bar(`vr-${status}`, pc(s), 'var(--now)', cur); bar('vr-open', 'var(--now)', '100%', ''); }
    if (next && next.start) bar('vr-next', pc(ax.pos(next.start)), '100%', esc(next.name));
  }
  const early = next && next.start && rec.last_day && next.start <= rec.last_day && status !== 'retired';
  const src = rec.status_source || {};
  const detail = o.detail ? `
        <p class="vr-detail">${[
    rec.replaced_by ? `Replaced by ${replacement(rec.replaced_by, m)}.` : '',
    src.url ? `<a href="${esc(src.url)}" rel="noopener">${src.official ? 'Vendor source' : 'Source (not the vendor)'}</a>${src.checked_on ? `, checked ${time(src.checked_on)}` : ''}` : 'No source recorded',
  ].filter(Boolean).join(' ')}</p>` : '';
  return `      <li class="vr-row"${o.detail ? ` id="x-${rec.slug}"` : ''}${rec.last_day && status !== 'retired' ? ` data-last-day="${rec.last_day}"` : ''} data-find="${esc([title(rec), rec.code, rec.vendor, rec.pack_id, rec.slug].filter(Boolean).join(' ').toLowerCase())}">
        <p class="vr-name">${href ? `<a href="${href}">${name}</a>` : `<span>${name}</span>`} <span class="st st-${status}">${STATUS[status]}</span></p>
        <div class="vr-track${early ? ' vr-both' : ''}" aria-hidden="true">${bars.join('')}<span class="vr-now"></span></div>
        <p class="vr-dates">${dateText(rec, status, m.today)}</p>${detail}
      </li>`;
}

/**
 * The version rail. `recs` are records of data/exams.json. Static HTML draws the line at the
 * check date; src/exam.js moves it to the visitor's date.
 * Options: detail (source and replacement under each row, and an id to link to), link (false = names
 * are plain text), names (Map of slug to short name), linkRetired (rows without an exam page link to
 * their row on /exam-changes/).
 */
function renderRail(recs, m, o = {}) {
  const ax = axis(m.today);
  const rows = recs.map((r) => railRow(r, R.effectiveStatus(r, m.today), m, ax, o)).join('\n');
  return `    <div class="vr${o.detail ? ' vr-has-detail' : ''}" style="--now:${pc(ax.pos(m.today))}" data-from="${ax.from}" data-to="${ax.to}">
      <div class="vr-axis" aria-hidden="true"><div class="vr-scale">${ax.years.map((y, i) => `<span class="vr-year" style="--s:${pc((i * 100) / 3)}">${y}</span>`).join('')}<span class="vr-today">${day(m.today)}</span></div></div>
      <ol class="vr-rows">
${rows}
      </ol>
    </div>`;
}

/* ── Questions ───────────────────────────────────────────────────────── */
function questionBlock(s, n, o = {}) {
  const { q } = s;
  const right = R.correctSet(q);
  const L = (i) => String.fromCharCode(65 + i);
  const h = o.tag || 'h3';
  const src = s.source_url ? `Source: <a href="${esc(s.source_url)}" rel="noopener">${esc(new URL(s.source_url).hostname.replace(/^www\./, ''))}</a>, checked ${time(s.checked_on)}. ` : '';
  return `      <article class="q" id="q-${esc(q.id)}" data-correct="${right.join(',')}">
        <${h} class="q-n">${o.heading || `Question ${n}`}</${h}>
        <p class="q-text">${rich(q.question)}</p>${right.length > 1 ? `\n        <p class="q-pick">Choose ${right.length}.</p>` : ''}
        <ol class="q-opts">
${q.options.map((o, i) => `          <li class="q-opt"><span class="q-b">${L(i)}</span><span class="q-t">${rich(o)}</span></li>`).join('\n')}
        </ol>
        <details class="q-why">
          <summary>Show the answer</summary>
          <p><strong>${right.length > 1 ? 'Answers' : 'Answer'}: ${right.map((i) => `${L(i)}. ${rich(q.options[i])}`).join(' and ')}</strong></p>
          <p>${rich(q.explanation)}</p>
          <p class="q-src">${src}<a href="/contact.html?q=${encodeURIComponent(q.id)}" rel="nofollow">Report this question</a></p>
        </details>
      </article>`;
}

/* ── Exam page ───────────────────────────────────────────────────────── */
const FACTS = [['questions', 'Questions'], ['time', 'Time'], ['price', 'Price'], ['passing_score', 'Passing score'], ['languages', 'Languages']];

function factsTable(rec, status) {
  const facts = new Map((rec.facts || []).filter((f) => f.value && f.source_url && f.checked_on).map((f) => [f.key, f]));
  const src = (f) => ` <a class="src" href="${esc(f.source_url)}" rel="noopener">source</a>`;
  const rows = [];
  const add = (k, v) => rows.push(`          <tr><th scope="row">${k}</th><td>${v}</td></tr>`);
  const ss = rec.status_source || {};
  add('Status', `<span class="st st-${status}">${STATUS[status]}</span>${ss.url ? ` <a class="src" href="${esc(ss.url)}" rel="noopener">source</a>` : ''}`);
  add('Code', rec.code ? esc(rec.code) : 'Not confirmed yet');
  if (rec.version) add('Version', esc(label(rec.version)));
  for (const [k, name] of FACTS) {
    const f = facts.get(k);
    if (f) add(esc(f.label || name), esc(f.value) + src(f));
    else if (k !== 'languages' && status !== 'retired') add(name, '<span class="muted">Not confirmed yet</span>');
  }
  return `        <table class="facts">
          <caption>Exam facts</caption>
          <tbody>
${rows.join('\n')}
          </tbody>
        </table>`;
}

function lastChecked(rec) {
  return [checkedOn(rec), ...(rec.facts || []).map((f) => f.checked_on), ...(rec.static_questions || []).map((s) => s.checked_on)]
    .filter((d) => R.ISO.test(d || '')).sort().pop() || null;
}

function statusSentence(rec, status, m) {
  const next = nextVersion(rec);
  const v = label(rec.version);
  const official = rec.status_source && rec.status_source.official;
  const soft = official ? '' : ' This is reported by other sites and not confirmed by the vendor.';
  if (status === 'retired') return `This exam is over${rec.last_day ? `: the last day was ${time(rec.last_day)}` : ''}.${rec.replaced_by ? ` It was replaced by ${replacement(rec.replaced_by, m)}.` : ''}${soft}`;
  if (status === 'unknown') return 'We have not confirmed yet whether this exam can still be booked.';
  const old = rec.bank_version && rec.bank_version !== rec.version ? esc(rec.bank_version) : '';
  let s = old ? `The version you can book is ${esc(v)}. These questions were written for ${old}, the version before it, so newer topics are missing.` : v ? `These questions cover ${esc(v)}.` : '';
  if (rec.last_day) s += ` The last day to take it is ${time(rec.last_day)}.`;
  if (next) s += next.start ? ` ${esc(next.name)} ${next.start <= m.today ? 'started' : 'starts'} on ${time(next.start)}.` : ` The next version is ${esc(next.name)}.`;
  if (rec.last_day || next) s += soft;
  return s.trim();
}

function examPage(e, m) {
  const { rec, pack, status } = e;
  const qs = R.printable(rec, pack.bank);
  const name = title(rec);
  const checked = lastChecked(rec);
  const exists = (u) => u && fs.existsSync(path.join(ROOT, u, 'index.html'));
  const vendorUrl = `/certifications/${pack.vendor.id}.html`;
  const next = [
    exists(rec.course) && `<li><a href="${rec.course}">Free ${esc(rec.name)} course</a></li>`,
    pack.pathId && `<li><a href="/path.html?pack=${pack.pathId}">Study step by step</a></li>`,
    `<li><a href="/study-planner/?pack=${encodeURIComponent(pack.id)}">Plan your study time</a></li>`,
    exists(rec.compare) && `<li><a href="${rec.compare}">Compare it with another exam</a></li>`,
    '<li><a href="/exam-changes/">See which exams are changing</a></li>',
  ].filter(Boolean);
  const domains = (rec.domains || []).filter((d) => d && d.name);
  const traps = (rec.traps || []).filter(Boolean);
  const intro = statusSentence(rec, status, m);

  const main = `    <div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/certifications/">Exams</a> / <a href="${vendorUrl}">${esc(pack.vendor.name)}</a> / ${esc(rec.name)}</nav>
      <h1>${rec.code ? esc(name).replace(esc(rec.code), `<span class="nobr">${esc(rec.code)}</span>`) : esc(name)} practice questions</h1>
      <p class="lede">${intro ? `${intro} ` : ''}Free, no signup, every answer explained.</p>
      <p class="actions"><a class="btn" href="${practiceUrl(pack.id, 'quick')}">Start a quick quiz</a> <a class="btn btn-2" href="${practiceUrl(pack.id, 'full')}">Take a full practice exam</a></p>
    </div>
    <section class="band" aria-labelledby="h-versions"><div class="wrap">
      <h2 class="h-small" id="h-versions">Version timeline</h2>
${renderRail([rec], m, { link: false })}
    </div></section>
    <div class="wrap exam-cols">
      <aside class="exam-side" aria-label="Exam facts">
${factsTable(rec, status)}
${checked ? `        <p class="muted">Last checked ${time(checked)}.</p>\n` : ''}      </aside>
      <div class="exam-main">
      <section aria-labelledby="h-questions">
        <h2 id="h-questions">${qs.length ? `${plural(qs.length, 'practice question')} with answers` : 'Practice questions'}</h2>
${qs.length ? `        <p>Pick an answer to check it, or open the answer directly. Each question links to the official documentation it was checked against. The quiz has ${plural(pack.count, 'question')} for this exam.</p>
${qs.map((s, i) => questionBlock(s, i + 1)).join('\n')}
        <p class="actions"><a class="btn" href="${practiceUrl(pack.id, 'quick')}">Practise with more questions</a></p>` : `        <p>We are still checking the questions for this page against the official documentation. You can already practise with all ${num(pack.count)} questions in the quiz.</p>`}
      </section>
${domains.length ? `      <section aria-labelledby="h-domains">
        <h2 id="h-domains">What the exam covers</h2>
        <table class="list">
          <thead><tr><th scope="col">Official domain</th><th scope="col" class="n">Weight</th></tr></thead>
          <tbody>
${domains.map((d) => `            <tr><td>${esc(d.name)}</td><td class="n">${d.weight ? esc(d.weight) : '<span class="muted">Not confirmed yet</span>'}</td></tr>`).join('\n')}
          </tbody>
        </table>
${rec.domains_source ? `        <p class="muted">From the <a href="${esc(rec.domains_source)}" rel="noopener">official exam outline</a>.</p>\n` : ''}      </section>\n` : ''}${traps.length ? `      <section aria-labelledby="h-traps">
        <h2 id="h-traps">Common traps</h2>
        <ul class="prose-list">
${traps.map((t) => `          <li>${rich(t)}</li>`).join('\n')}
        </ul>
      </section>\n` : ''}      <section aria-labelledby="h-next">
        <h2 id="h-next">Keep going</h2>
        <ul class="prose-list">
          ${next.join('\n          ')}
        </ul>
      </section>
      </div>
    </div>`;

  const crumbs = [['Home', '/'], ['Exams', '/certifications/'], [pack.vendor.name, vendorUrl], [rec.name, e.url]];
  const ld = [breadcrumb(crumbs)];
  if (checked) ld.push({ '@context': 'https://schema.org', '@type': 'WebPage', name: `${name} practice questions`, url: `https://certquests.com${e.url}`, dateModified: checked });
  return page({
    urlPath: e.url,
    title: `${name} practice questions, free | CertQuests`,
    description: `Free ${name} practice questions${qs.length ? ` with every answer explained: ${qs.length} on this page, ${num(pack.count)} in the quiz` : `: ${num(pack.count)} in the quiz, every answer explained`}. No signup.`,
    index: e.indexable,
    main, ld,
    scripts: `  <script src="/src/exam.js?v=${VERSION}" defer></script>\n`,
  });
}

const breadcrumb = (items) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `https://certquests.com${u}` })),
});

/* ── Lists ───────────────────────────────────────────────────────────── */
const ORDER = { live: 0, changing: 0, unknown: 1, retired: 2 };
const statusCell = (p) => (p.rec ? `<span class="st st-${p.status}">${STATUS[p.status]}</span>` : '<span class="muted">Not checked yet</span>');
const finder = (id, lab, hint, unit) => `      <form class="finder" role="search" data-finder="${id}" data-unit="${unit}" hidden>
        <label for="${id}-q">${lab}</label>
        <input id="${id}-q" type="search" autocomplete="off" spellcheck="false" placeholder="${hint}" />
        <p class="muted" role="status"></p>
      </form>`;
const findKeys = (p) => esc([p.name, p.rec && title(p.rec), p.rec && p.rec.code, p.id, p.vendor.name, p.rec && p.rec.slug].filter(Boolean).join(' ').toLowerCase());

function listTable(packs, m, { over = false, caption }) {
  const rows = packs.map((p) => {
    const url = p.exam ? p.exam.url : practiceUrl(p.id, 'quick');
    const last = p.rec && p.rec.last_day ? time(p.rec.last_day) : '<span class="muted">Not confirmed</span>';
    const links = [`<a href="${practiceUrl(p.id, 'quick')}">Quick quiz</a>`, `<a href="${practiceUrl(p.id, 'full')}">Full exam</a>`, p.pathId && `<a href="/path.html?pack=${p.pathId}">Step by step</a>`].filter(Boolean).join(' ');
    const ends = p.status === 'changing' && p.rec.last_day ? ` <span class="nowrap">until ${time(p.rec.last_day)}</span>` : '';
    return over
      ? `            <tr data-find="${findKeys(p)}"><th scope="row"><a href="${url}">${codes(packTitle(p))}</a></th><td data-l="Status">${statusCell(p)}</td><td data-l="Last day">${last}</td><td data-l="Replaced by">${replacement(p.rec.replaced_by, m) || '<span class="muted">Not recorded</span>'}</td></tr>`
      : `            <tr data-find="${findKeys(p)}"><th scope="row"><a href="${url}">${codes(packTitle(p))}</a></th><td data-l="Status">${statusCell(p)}${ends}</td><td data-l="Questions" class="n">${num(p.count)}</td><td class="row-links" data-l="Practise">${links}</td></tr>`;
  }).join('\n');
  return `        <table class="list list-exams">
          <caption>${caption}</caption>
          <thead><tr>${(over ? ['Exam', 'Status', 'Last day', 'Replaced by'] : ['Exam', 'Status', 'Questions', 'Practise']).map((h) => `<th scope="col"${h === 'Questions' ? ' class="n"' : ''}>${h}</th>`).join('')}</tr></thead>
          <tbody>
${rows}
          </tbody>
        </table>`;
}
const sortPacks = (a, b) => ORDER[a.status] - ORDER[b.status] || (b.exam ? 1 : 0) - (a.exam ? 1 : 0) || b.count - a.count || (a.id < b.id ? -1 : 1);

function vendorPage(v, m) {
  const list = [...v.packs].sort(sortPacks);
  const current = list.filter((p) => p.status !== 'retired');
  const over = list.filter((p) => p.status === 'retired');
  const qs = current.reduce((n, p) => n + p.count, 0);
  const url = `/certifications/${v.id}.html`;
  const index = INDEXED_VENDORS.has(v.id) || v.packs.some((p) => p.exam && p.exam.indexable);
  const what = current.length ? `${plural(current.length, 'exam')} with ${plural(qs, 'practice question')}.` : 'Every exam we cover from this vendor is over.';
  const main = `    <div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/certifications/">Exams</a> / ${esc(v.name)}</nav>
      <h1>${esc(v.name)} practice questions</h1>
      <p class="lede">${what} Free, no signup, every answer explained.</p>
${current.length ? listTable(current, m, { caption: `${esc(v.name)} exams` }) : ''}
${over.length ? `      <h2>Exams that are over</h2>
      <p>You can no longer book these. The old questions stay available.</p>
${listTable(over, m, { over: true, caption: `${esc(v.name)} exams that are over` })}` : ''}
      <p>${current.some((p) => !p.rec) ? '“Not checked yet” means we have not confirmed with the vendor that the exam can still be booked. ' : ''}<a href="/exam-changes/">See all exam changes</a> or <a href="/certifications/">all exams</a>.</p>
    </div>`;
  const names = current.slice(0, 3).map(packTitle).join(', ');
  return page({
    urlPath: url,
    title: `${v.name} practice questions, free | CertQuests`,
    description: `Free ${v.name} practice questions${names ? ` for ${names}${current.length > 3 ? ' and more' : ''}` : ''}. Every answer explained, no signup.`,
    index, main,
    ld: [breadcrumb([['Home', '/'], ['Exams', '/certifications/'], [v.name, url]])],
    scripts: `  <script src="/src/exam.js?v=${VERSION}" defer></script>\n`,
  });
}

function hubPage(m) {
  const cur = m.packs.filter((p) => p.status !== 'retired');
  const over = m.packs.length - cur.length;
  const groups = m.vendors.map((v) => `      <section class="vendor" aria-labelledby="v-${v.id}">
        <h2 id="v-${v.id}"><a href="/certifications/${v.id}.html">${esc(v.name)}</a></h2>
        <ul class="exam-list">
${[...v.packs].sort(sortPacks).map((p) => `          <li data-find="${findKeys(p)}"><a href="${p.exam ? p.exam.url : practiceUrl(p.id, 'quick')}">${codes(packTitle(p))}</a> <span class="ex-meta">${statusCell(p)}${p.rec && p.rec.last_day ? ` <span>${p.status === 'retired' ? 'ended' : 'until'} ${time(p.rec.last_day)}</span>` : ''} <span>${plural(p.count, 'question')}</span></span></li>`).join('\n')}
        </ul>
      </section>`).join('\n');
  const main = `    <div class="wrap">
      <h1>Find your exam</h1>
      <p class="lede">Free practice questions with every answer explained. No signup.</p>
${finder('exams', 'Exam name or code', 'For example SY0-701', 'exam')}
      <p class="muted" id="hub-count">${plural(cur.length, 'exam')} to practise for${over ? `, and ${num(over)} that ${over === 1 ? 'is' : 'are'} over` : ''}. “Not checked yet” means we have not confirmed with the vendor that the exam can still be booked. <a href="/exam-changes/">See all exam changes</a>.</p>
      <p class="no-hit" hidden>No exam matches. Try the code, or <a href="/contact.html">ask us to add it</a>.</p>
    </div>
    <div class="wrap vendors">
${groups}
    </div>`;
  return page({
    urlPath: '/certifications/',
    title: 'All IT exams: free practice questions | CertQuests',
    description: `Free practice questions for ${cur.length} IT exams from Cisco, AWS, Microsoft, CompTIA and more, with the status of each exam. Every answer explained, no signup.`,
    main,
    ld: [breadcrumb([['Home', '/'], ['Exams', '/certifications/']])],
    scripts: `  <script src="/src/exam.js?v=${VERSION}" defer></script>\n`,
  });
}

function changesPage(m) {
  const recs = m.data.exams.map((r) => ({ r, s: R.effectiveStatus(r, m.today) }));
  const byDate = (dir) => (a, b) => {
    const x = a.r.last_day || '', y = b.r.last_day || '';
    if (x !== y) return !x ? 1 : !y ? -1 : (x < y ? -1 : 1) * dir;
    return title(a.r) < title(b.r) ? -1 : 1;
  };
  const pick = (s, dir) => recs.filter((x) => x.s === s).sort(byDate(dir)).map((x) => x.r);
  const groups = [
    ['changing', 'Changing', 'Still bookable, but a last day or a new version is known.', pick('changing', 1)],
    ['live', 'Live', 'Bookable when we last checked.', pick('live', 1)],
    ['retired', 'Over', 'These exams can no longer be booked.', pick('retired', -1)],
    ['unknown', 'Not confirmed', 'We looked but could not confirm the status.', pick('unknown', 1)],
  ].filter((g) => g[3].length);
  const unchecked = m.vendors.map((v) => [v, v.packs.filter((p) => !p.rec)]).filter((x) => x[1].length);
  const main = `    <div class="wrap">
      <h1>Is your exam still live?</h1>
      <p class="lede">Exam codes change. This page shows which versions you can still book, when they end and what replaces them.</p>
${finder('changes', 'Exam name or code', 'For example AZ-500', 'exam')}
      <p class="no-hit" hidden>We have not checked this exam yet. Look it up on the vendor’s own site before you book.</p>
      <p class="muted">Last checked ${time(m.today)}. ${plural(recs.length, 'exam')} checked. The vertical line is today. An open end means we found no end date.</p>
    </div>
${groups.map(([id, h, text, rs], i) => `    <section class="${i % 2 ? '' : 'band'}" aria-labelledby="g-${id}" data-group><div class="wrap">
      <h2 id="g-${id}">${h}</h2>
      <p>${text}</p>
${renderRail(rs, m, { detail: true })}
    </div></section>`).join('\n')}
${unchecked.length ? `    <section aria-labelledby="g-unchecked"><div class="wrap">
      <h2 id="g-unchecked">Not checked yet</h2>
      <p>We have questions for these exams but have not confirmed their status with the vendor.</p>
      <ul class="prose-list">
${unchecked.map(([v, ps]) => `        <li><strong>${esc(v.name)}:</strong> ${ps.map((p) => esc(p.name)).join(', ')}</li>`).join('\n')}
      </ul>
    </div></section>` : ''}`;
  return page({
    urlPath: '/exam-changes/',
    title: 'IT exam changes: live, changing and retired exams | CertQuests',
    description: 'Check whether an IT exam code is still live, when it ends and what replaces it, with a source and the date we checked each one.',
    main,
    ld: [breadcrumb([['Home', '/'], ['Exam changes', '/exam-changes/']]), { '@context': 'https://schema.org', '@type': 'WebPage', name: 'IT exam changes', url: 'https://certquests.com/exam-changes/', dateModified: m.today }],
    scripts: `  <script src="/src/exam.js?v=${VERSION}" defer></script>\n`,
  });
}

function sitemap(m) {
  const urls = [['/exam-changes/', m.today], ...m.exams.filter((e) => e.indexable).map((e) => [e.url, lastChecked(e.rec) || m.today]).sort()];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, d]) => `  <url><loc>https://certquests.com${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}
</urlset>
`;
}

const TOOL = { codes, title, time, breadcrumb, STATUS };

/** Every generated file as { "relative/path": contents }. Writes nothing. */
function build(opts = {}) {
  const m = loadModel(opts);
  const files = {
    'index.html': homePage(m, { renderRail, questionBlock, codes, num, title, practiceUrl, printable: R.printable }, m.index, fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')),
    'about/index.html': T.aboutPage(m, TOOL),
    'career-quiz/index.html': T.quizPage(m, TOOL),
    'study-planner/index.html': T.plannerPage(m, TOOL),
    'cheatsheets/index.html': T.cheatPage(readJson(path.join(ROOT, 'data/cheatsheets.json')), TOOL),
    'exams/index.html': redirectStub('/certifications/', 'All exams'),
    'exam-changes/index.html': changesPage(m),
    'certifications/index.html': hubPage(m),
    'sitemap-exams.xml': sitemap(m),
  };
  for (const v of m.vendors) files[`certifications/${v.id}.html`] = vendorPage(v, m);
  for (const e of m.exams) files[`exams/${e.slug}/index.html`] = examPage(e, m);
  return { files, model: m };
}

function main() {
  const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
  const data = arg('data') ? path.resolve(arg('data')) : path.join(ROOT, 'data/exams.json');
  const out = arg('out') ? path.resolve(arg('out')) : ROOT;
  const check = process.argv.includes('--check');
  if (!fs.existsSync(data)) { console.error(`gen-exam-pages: ${data} does not exist`); process.exit(1); }
  const { files, model } = build({ data });
  const changed = [];
  for (const [rel, html] of Object.entries(files)) {
    const f = path.join(out, rel);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === html) continue;
    changed.push(rel);
    if (!check) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }
  }
  // Exam pages left over from a renamed or removed slug are reported, never deleted.
  const dir = path.join(out, 'exams');
  const stale = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'index.html')) && !files[`exams/${d}/index.html`]) : [];
  console.log(`gen-exam-pages: ${Object.keys(files).length} files, ${changed.length} ${check ? 'out of date' : 'written'}`);
  if (stale.length) console.log(`  not in the data any more, delete or redirect by hand: ${stale.map((s) => `exams/${s}/`).join(', ')}`);
  for (const e of model.exams) console.log(`  ${e.indexable ? 'index  ' : 'noindex'} ${e.url}${e.indexable ? '' : `  ${e.problems.join('; ')}`}`);
  if (check && changed.length) { console.error(`Out of date: ${changed.join(', ')}\nRun: node scripts/gen-exam-pages.js`); process.exit(1); }
}

module.exports = { build, loadModel, renderRail, questionBlock, factsTable, lastChecked, replacement, breadcrumb, statusCell, axis, title, codes, day, time, num, plural, practiceUrl, packTitle, sortPacks, STATUS, INDEXED_VENDORS };
if (require.main === module) main();
