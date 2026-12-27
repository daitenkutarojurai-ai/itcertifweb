#!/usr/bin/env node
/**
 * scripts/sync-header.js — puts the shared header and footer (scripts/lib/chrome.js) on pages.
 *
 *   node scripts/sync-header.js                       every page of the site
 *   node scripts/sync-header.js news careers/devops-engineer index.html
 *                                                     only these folders and files
 *   --no-footer   leave footers alone
 *   --check       write nothing, exit 1 if a page would change
 *
 * On each page it also makes sure that the font and site.css are linked (site.css last), that
 * <html> carries cq-light or cq-dark (dark when neither is there: run scripts/retheme.js for
 * light), and that the ?v= cache keys are current.
 * Not touched: redirect stubs, pages without a header, and a footer marked data-custom.
 * Running it twice changes nothing.
 */
const fs = require('fs');
const path = require('path');
const C = require('./lib/chrome.js');

const ROOT = path.resolve(__dirname, '..');
const SKIP = new Set(['node_modules', '.git', '.agents', '.github', '.claude', 'docs', 'audits', 'data', 'test', 'scripts', 'supabase']);
const HEADER_RE = /[ \t]*<header class="web-header"[^>]*>[\s\S]*?<\/header>/;
const FOOTER_RE = /[ \t]*<footer class="web-footer"[^>]*>[\s\S]*?<\/footer>/;

function findHtml(target, out = []) {
  if (fs.statSync(target).isFile()) { if (target.endsWith('.html')) out.push(target); return out; }
  for (const e of fs.readdirSync(target, { withFileTypes: true })) {
    if (e.isDirectory() ? SKIP.has(e.name) : !e.name.endsWith('.html')) continue;
    findHtml(path.join(target, e.name), out);
  }
  return out;
}

/** Links the current font and site.css after every other stylesheet and inline <style> of the head. */
function ensureHead(html) {
  const end = html.search(/<\/head>/i);
  if (end < 0) return html;
  let head = html.slice(0, end);
  // A light page that already has both keeps its own order: the generators may put a small sheet after them.
  const fonts = head.match(/fonts\.googleapis\.com\/css2/g) || [];
  if (/<html\b[^>]*\bcq-light\b/.test(head) && fonts.length === 1 && head.includes(C.FONT_LINK) && head.includes('/src/styles/site.css')) return html;
  head = head.replace(/\n?[ \t]*<link rel="stylesheet" href="\/src\/styles\/site\.css[^>]*>/g, '');
  head = head.replace(/\n?[ \t]*<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^>]*>/g, '');
  head = head.replace(/\s*$/, `\n  ${C.FONT_LINK}`);
  return `${head.replace(/\s*$/, '')}\n  ${C.SITE_CSS}\n${html.slice(end)}`;
}

function ensureTheme(html) {
  const tag = (html.match(/<html\b[^>]*>/i) || [''])[0];
  if (!tag || /\bcq-(light|dark)\b/.test(tag)) return html;
  const next = /class="/.test(tag) ? tag.replace('class="', 'class="cq-dark ') : tag.replace(/>$/, ' class="cq-dark">');
  return html.replace(tag, next);
}

const bumpVersions = (html) => html.replace(/((?:src|href)="[^"]*\.(?:css|js)\?v=)\d+"/g, `$1${C.VERSION}"`);

function apply(html, urlPath, { footer = true } = {}) {
  if (/<meta http-equiv="refresh"/i.test(html)) return { status: 'stub', html };
  if (!HEADER_RE.test(html)) return { status: 'no-header', html };
  let out = html.replace(HEADER_RE, () => C.header(urlPath));
  if (footer) {
    const old = out.match(FOOTER_RE);
    if (old) { if (!/^\s*<footer[^>]*\bdata-custom\b/.test(old[0])) out = out.replace(FOOTER_RE, () => C.footer()); }
    else {
      // No site footer yet: put it after the content, before the scripts that end the body.
      const bodyEnd = out.lastIndexOf('</body>');
      const tail = out.slice(0, bodyEnd).match(/(?:\s*<script\b[^>]*>(?:(?!<\/script>)[\s\S])*<\/script>)*\s*$/);
      out = `${out.slice(0, tail.index)}\n\n${C.footer()}\n${out.slice(tail.index)}`;
    }
  }
  out = bumpVersions(ensureTheme(ensureHead(out)));
  return { status: out === html ? 'unchanged' : 'updated', html: out };
}

function urlPathFor(file) {
  return `/${path.relative(ROOT, file).replace(/\\/g, '/')}`.replace(/\/index\.html$/, '/');
}

function main() {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const targets = args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(a));
  const missing = targets.filter((t) => !fs.existsSync(t));
  if (missing.length) { console.error(`sync-header: not found: ${missing.join(', ')}`); process.exit(1); }
  const files = [...new Set((targets.length ? targets : [ROOT]).flatMap((t) => findHtml(t)))];
  const counts = {};
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    const r = apply(src, urlPathFor(f), { footer: !flags.has('--no-footer') });
    counts[r.status] = (counts[r.status] || 0) + 1;
    if (r.status === 'no-header' && targets.length) console.log(`no header: ${path.relative(ROOT, f)}`);
    if (r.status === 'updated') {
      if (flags.has('--check')) console.log(`would change: ${path.relative(ROOT, f)}`);
      else fs.writeFileSync(f, r.html);
    }
  }
  console.log('sync-header:', counts);
  if (flags.has('--check') && counts.updated) process.exit(1);
}

module.exports = { apply, ensureHead, bumpVersions, findHtml, urlPathFor };
if (require.main === module) main();
