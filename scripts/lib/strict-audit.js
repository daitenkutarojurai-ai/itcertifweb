/**
 * scripts/lib/strict-audit.js — the extra checks of `audit-content.js --strict`.
 * Every function takes the site root, so the tests can run them on a small folder.
 */
const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', '.git', '.github', '.agents', '.claude', 'docs', 'audits', 'data', 'test', 'scripts', 'supabase', 'functions']);
const ORIGIN = 'https://zerodaystories.com';

const isStub = (html) => /<meta http-equiv="refresh"/i.test(html);
const isNoindex = (html) => /<meta\b(?=[^>]*\bname="robots")(?=[^>]*\bcontent="[^"]*noindex)[^>]*>/i.test(html);

function htmlFiles(root, dir = '', out = []) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) htmlFiles(root, rel, out); }
    else if (e.name.endsWith('.html')) out.push(rel);
  }
  return out;
}

/** The file that answers a URL path on GitHub Pages, or null. */
function fileFor(root, urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  p = p.replace(/^\/+/, '');
  const isFile = (f) => { const a = path.join(root, f); return fs.existsSync(a) && fs.statSync(a).isFile(); };
  if (p === '' || p.endsWith('/')) return isFile(`${p}index.html`) ? `${p}index.html` : null;
  for (const c of [p, `${p}.html`, `${p}/index.html`]) if (isFile(c)) return c;
  return null;
}

function sitemapUrls(root) {
  return ['sitemap.xml', 'sitemap-exams.xml'].flatMap((f) => {
    const a = path.join(root, f);
    if (!fs.existsSync(a)) return [];
    return [...fs.readFileSync(a, 'utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => ({ sitemap: f, url: m[1] }));
  });
}

/** Sitemap URLs that have no file, are a redirect stub, are noindex, or are listed twice. */
function sitemapProblems(root) {
  const out = [], seen = new Map();
  for (const { sitemap, url } of sitemapUrls(root)) {
    if (!url.startsWith(`${ORIGIN}/`)) { out.push(`${url}: not on ${ORIGIN} (${sitemap})`); continue; }
    if (seen.has(url)) out.push(`${url}: listed twice (${seen.get(url)}, ${sitemap})`);
    seen.set(url, sitemap);
    const f = fileFor(root, url.slice(ORIGIN.length).split(/[?#]/)[0]);
    if (!f) { out.push(`${url}: no file (${sitemap})`); continue; }
    if (!f.endsWith('.html')) continue;
    const html = fs.readFileSync(path.join(root, f), 'utf8');
    if (isStub(html)) out.push(`${url}: redirect stub (${sitemap})`);
    else if (isNoindex(html)) out.push(`${url}: noindex (${sitemap})`);
  }
  return out;
}

/** Internal links that lead to a missing page or to a redirect stub, grouped by target. */
function linkProblems(root) {
  const bad = new Map();
  const cache = new Map();
  const verdict = (p) => {
    if (!cache.has(p)) {
      const f = fileFor(root, p);
      cache.set(p, !f ? 'missing' : f.endsWith('.html') && isStub(fs.readFileSync(path.join(root, f), 'utf8')) ? 'redirect stub' : null);
    }
    return cache.get(p);
  };
  for (const rel of htmlFiles(root)) {
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    if (isStub(html)) continue;
    const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    const base = `${ORIGIN}/${rel.replace(/(^|\/)index\.html$/, '$1')}`;
    for (const m of body.matchAll(/<a\b[^>]*?\shref=(?:"([^"]*)"|'([^']*)')/gi)) {
      const raw = (m[1] ?? m[2]).replace(/&amp;/g, '&').trim();
      if (!raw || raw.startsWith('#') || /^(?!https?:)[a-z][a-z0-9+.-]*:/i.test(raw)) continue;
      let u;
      try { u = new URL(raw, base); } catch { u = null; }
      if (!u) { bad.set(raw, { why: 'not a valid address', from: [rel] }); continue; }
      if (u.origin !== ORIGIN) continue;
      const why = verdict(u.pathname);
      if (!why) continue;
      const e = bad.get(u.pathname) || { why, from: [] };
      if (!e.from.includes(rel)) e.from.push(rel);
      bad.set(u.pathname, e);
    }
  }
  return [...bad].sort((a, b) => b[1].from.length - a[1].from.length)
    .map(([p, e]) => `${p}: ${e.why}, linked from ${e.from.length} page${e.from.length === 1 ? '' : 's'} (${e.from.slice(0, 3).join(', ')}${e.from.length > 3 ? ', …' : ''})`);
}

/**
 * /exams/ pages that say "index" although their data breaks the index rule, or that have fewer
 * than 20 complete questions in the HTML itself. `exams` is the list from gen-exam-pages.
 */
function examPageProblems(root, exams, min = 20) {
  const out = [];
  const bySlug = new Map(exams.map((e) => [e.slug, e]));
  const dir = path.join(root, 'exams');
  if (!fs.existsSync(dir)) return out;
  for (const slug of fs.readdirSync(dir)) {
    const f = path.join(dir, slug, 'index.html');
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8');
    if (isStub(html) || isNoindex(html)) continue;
    const e = bySlug.get(slug);
    if (!e) { out.push(`exams/${slug}/: indexable but not in data/exams.json`); continue; }
    if (e.problems.length) out.push(`exams/${slug}/: indexable but ${e.problems.join('; ')}`);
    const n = completeQuestions(html);
    if (n < min) out.push(`exams/${slug}/: only ${n} complete questions in the HTML`);
  }
  return out;
}

/** Questions in the raw HTML that have 2+ options, an answer, an explanation and a source link. */
function completeQuestions(html) {
  return (html.match(/<article class="q"[\s\S]*?<\/article>/g) || []).filter((q) =>
    (q.match(/<li class="q-opt">/g) || []).length >= 2
    && /<strong>Answers?: [A-Z]\. /.test(q)
    && /<\/strong><\/p>\s*<p>[^<\s]/.test(q.replace(/<p>(<code>)/g, '<p>$1x').replace(/<p><code>x/g, '<p>x'))
    && /class="q-src">Source: <a href="https:\/\//.test(q)).length;
}

module.exports = { isStub, isNoindex, htmlFiles, fileFor, sitemapUrls, sitemapProblems, linkProblems, examPageProblems, completeQuestions };
