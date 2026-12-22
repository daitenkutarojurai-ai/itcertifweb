#!/usr/bin/env node
/**
 * scripts/retheme.js — moves dark content pages to the light theme.
 *
 *   node scripts/retheme.js learning news/some-story careers/career.css
 *   --check    write nothing, print what would change
 *   --strict   exit 1 when a colour is not known
 *
 * Takes .html and .css files or folders (paths are required, there is no "whole site" default).
 * In <style> blocks, style="" attributes, SVG paint attributes and .css files it replaces the known
 * dark colours with the tokens of src/styles/site.css, according to the property that uses them:
 *   text      light and accent colours -> ink, greys -> pencil, green -> live, red -> over
 *   surfaces  dark panels and tints -> form; solid accent fills (buttons, badges) -> ink with white text
 *   lines     -> rule
 * It also removes gradients, shadows, blur, wide letter-spacing and capitals, brings radius down to
 * 4 px, swaps the old fonts, adds cq-light, the font and site.css, and drops the floating squid.
 *
 * A colour it does not know is left as it is and printed with file and property. Running it twice
 * changes nothing. It cannot judge the result: check contrast in a browser afterwards.
 */
const fs = require('fs');
const path = require('path');
const { ensureHead, bumpVersions } = require('./sync-header.js');

const INK = 'var(--cq-ink)', PENCIL = 'var(--cq-pencil)', FORM = 'var(--cq-form)', SHEET = 'var(--cq-sheet)', RULE = 'var(--cq-rule)', LIVE = 'var(--cq-live)', OVER = 'var(--cq-over)';
const set = (s) => new Set(s.trim().split(/\s+/));

// Dark surfaces of the old theme.
const DARK = set(`#000 #000000 #06080f #07091a #0a0f1d #0b1120 #0c1120 #0c1a14 #0d1f38 #0a1628 #081510 #1a0d18 #0d1f2a #101c38 #0f1d3a #0d1a2e
  #071a10 #0c2218 #1a0d14 #150d1f #111d3a #13110a #101729 #161f33 #1f2a40 #0e1424 #1a2236 #0e0820 #1c1917 #1f2937 #0f172a #111827 #0a0e1a #0d1117 #0b0f1a #1e293b
  #0a0f1c #0a0e18 #080c18 #0f1420 #0c1530 #0d1526 #0a1020 #141b2e #0a1a2f #0e1528 #0f1629 #131a2b #1a1a2e #2d1b00 #1f1300 #1a0f00 #1a1200 #0f0a00 #0a0a0a #111 #111111 #1a1a1a #222 #222222 #333 #333333`);
// Text colours that were light enough to read on dark.
const LIGHT = set(`#fff #ffffff #e8edf8 #cfd6e6 #f1f5fb #d8e2f5 #b9bdc9 #c8d3e8 #f0f4ff #b0bcd6 #b8c4d8 #9eb0cc #b0bdd4 #b8c2d8 #cfe1ff #cbd5e1 #f1f5ff #b8c8de #bfcfe5 #a8b6d1
  #e2e8f0 #f8fafc #eef2fb #cfd8e8 #dbe4f3 #c5d0e6 #e5e7eb #d1d5db #f3f4f6 #f1f5f9 #dde5f4 #aab8d0 #c9d4e8 #a9b8d3 #d5deef #c0cce0 #e6ecf7 #eaf0fb #ddd #eee #ccc #d1d9ea #d4c5a0`);
const GREY = set(`#7c90ae #3d4f6a #506885 #94a3b8 #7c87a3 #6d80a0 #9aabc6 #8a9bba #64748b #93a3c2 #5b6d8c #9ca3af #6b7280 #8094b4 #475569 #5a6b87 #8b9cb8 #4a5c78 #4a5f7a #888 #999 #aaa #666`);
const GREEN = set(`#34d399 #6ee7b7 #10b981 #4ade80 #22c55e #a7f3d0 #86efac #059669 #16a34a #15803d #bbf7d0 #34a853 #047857 #166534 #a3e635 #65a637 #1ed760`);
const RED = set(`#f43f5e #f87171 #ef4444 #fca5a5 #fecaca #e11d48 #dc2626 #fb7185 #fda4af #b91c1c #fecdd3 #be123c #ffb3bf`);
// Theme accents and vendor colours. The new design does not use vendor colours.
const ACCENT = set(`#f59e0b #fbbf24 #fcd34d #fde68a #d97706 #b45309 #fdba74 #fed7aa #f97316 #fb923c #ea580c #fef3c7 #e8a800 #facc15 #eab308 #ff9900 #ffb84d
  #60a5fa #3b82f6 #2563eb #1d4ed8 #93c5fd #a5c2ff #bfdbfe #93b8fb #38bdf8 #7dd3fc #bae6fd #22d3ee #0ea5e9 #0284c7 #06b6d4 #67e8f9 #50e6ff #5ba0d8 #14b8a6 #2dd4bf #5eead4 #0891b2 #1e40af #dbeafe
  #a78bfa #c4b5fd #a5b4fc #818cf8 #6366f1 #4f46e5 #8b5cf6 #7c3aed #a855f7 #9333ea #c084fc #d8b4fe #f472b6 #ec4899 #db2777 #f9a8d4 #ddd6fe #e9d5ff #6d28d9 #4338ca #c7d2fe #e879f9 #d946ef
  #0078d4 #0089d6 #4285f4 #326ce5 #c8202f #c8203c #1d6fbb #1d63ed #7b42bc #ee3124 #ee0000 #2496ed #e2231a #7a1fa2 #c41230 #c8102e #1f4e79 #049fd9 #1ba0d7 #da291c #fa582d #00a1e0 #62d84e #81b5a1 #844fba #ffd814
  #ea4335 #fbbc05 #fbbc04 #cc0000 #e95420 #ff6600 #ff4500 #f80000 #047481 #1ebe5a #29b5e8 #004b87 #00bceb #e6522c #3f9c35 #c74634 #5b9ee0 #f04e23 #ffb74d #e68a00 #7eb9f5 #006cbf #0066b3 #d4a85a #a5f3fc #d1c4ff`);
const OURS = set('#10231c #4a5a53 #5a8c74 #1c6b4f #8a5a00 #b3261e #e4f0ea');

const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g;
const TEXT_PROPS = /^(color|fill|stroke|-webkit-text-fill-color|caret-color|text-decoration-color|text-decoration|stop-color|accent-color)$/;
const LINE_PROPS = /^(border(-(top|right|bottom|left|inline|block)(-(start|end))?)?(-color)?|outline(-color)?|column-rule(-color)?)$/;
const norm = (c) => c.toLowerCase().replace(/\s+/g, '');

function kind(raw) {
  const c = norm(raw);
  const m = c.match(/^rgba?\(([\d.]+),([\d.]+),([\d.]+)(?:,([\d.]+%?))?\)$/);
  if (m) {
    const [r, g, b] = m.slice(1, 4).map(Number);
    const a = m[4] === undefined ? 1 : parseFloat(m[4]) / (m[4].endsWith('%') ? 100 : 1);
    if (a === 0) return 'none';
    if (Math.max(r, g, b) < 70) return a < 0.5 ? 'tint' : 'dark';
    if (a < 0.6) return 'tint';
    return Math.min(r, g, b) > 170 ? 'light' : 'accent';
  }
  if (DARK.has(c)) return 'dark';
  if (LIGHT.has(c)) return 'light';
  if (GREY.has(c)) return 'grey';
  if (GREEN.has(c)) return 'green';
  if (RED.has(c)) return 'red';
  if (ACCENT.has(c)) return 'accent';
  if (OURS.has(c)) return 'ours';
  return null;
}
const SOLID = new Set(['accent', 'green', 'red']);

/** Rewrites the declarations of one rule or style attribute. */
function block(css, ctx) {
  const decls = css.split(/;(?![^(]*\))/);
  const parsed = decls.map((d) => {
    const m = d.match(/^((?:\s|\/\*[\s\S]*?\*\/)*)([-\w]+)(\s*:\s*)([\s\S]*?)(\s*)$/);
    return m ? { lead: m[1], prop: m[2], sep: m[3], val: m[4], tail: m[5] } : { raw: d };
  });
  const bgs = parsed.filter((d) => d.prop && /^background(-color|-image)?$/.test(d.prop));
  const kinds = bgs.flatMap((d) => (d.val.match(COLOR) || []).map(kind));
  const clipText = parsed.some((d) => /background-clip$/.test(d.prop || '') && /\btext\b/.test(d.val));
  // A fill taken from an accent variable (var(--cta-color, …)) is solid too: those variables become ink.
  const accentVar = bgs.some((d) => /^\s*var\(--[\w-]*(accent|cta|brand|cert-color|color|primary)\b/.test(d.val) && !/(dim|glow|soft|bg)\b/.test(d.val));
  const solid = !clipText && (accentVar || kinds.some((k) => SOLID.has(k))) && !kinds.includes('dark');
  const unknown = (c, prop) => { ctx.unknown.push(`${ctx.file}: ${prop}: ${c}`); return c; };

  for (const d of parsed) {
    if (!d.prop) continue;
    const p = d.prop.toLowerCase();
    const imp = /!important\s*$/.test(d.val) ? ' !important' : '';
    const colours = d.val.match(COLOR) || [];
    if (/^(-webkit-)?background-clip$/.test(p) && /\btext\b/.test(d.val)) { d.drop = true; continue; }
    if (clipText && /^background/.test(p)) { d.drop = true; continue; }
    if (clipText && /^(color|-webkit-text-fill-color)$/.test(p) && /transparent/.test(d.val)) { d.prop = 'color'; d.val = INK + imp; continue; }
    if (p === 'color-scheme' && /dark/.test(d.val)) { d.val = 'light'; continue; }
    if (/^(box-shadow|text-shadow)$/.test(p) && d.val !== 'none') { d.val = `none${imp}`; continue; }
    if (/^(-webkit-)?backdrop-filter$/.test(p)) { d.val = `none${imp}`; continue; }
    if (p === 'filter' && /drop-shadow|blur|brightness/.test(d.val)) { d.val = `none${imp}`; continue; }
    if (p === 'text-transform' && /uppercase/.test(d.val)) { d.val = `none${imp}`; continue; }
    if (p === 'letter-spacing' && /^0*\.?\d/.test(d.val) && parseFloat(d.val) > 0) { d.val = `normal${imp}`; continue; }
    if (p === 'border-radius' && !/50%|var\(/.test(d.val)) { d.val = d.val.replace(/\b(\d+(?:\.\d+)?)px/g, (x, n) => (Number(n) > 4 ? '4px' : x)); continue; }
    if (p === 'font-family' || p === 'font') {
      const code = /\b(code|pre|kbd|samp|mono|terminal|cmd|cli)\b/i.test(ctx.selector || '');
      d.val = d.val.replace(/(['"]?(?:JetBrains Mono|IBM Plex Mono|Fira Code)['"]?(?:\s*,\s*[^,;!]+)*)/, code ? 'var(--cq-mono)' : 'var(--cq-font)')
        .replace(/(['"]?(?:Outfit|Space Grotesk|DM Sans|Inter)['"]?(?:\s*,\s*(?:['"][^'"]+['"]|var\([^)]*\)|[-\w]+))*)/, 'var(--cq-font)');
      continue;
    }
    if (!colours.length) continue;

    if (TEXT_PROPS.test(p)) {
      d.val = d.val.replace(COLOR, (c) => {
        const k = kind(c);
        if (k === null) return unknown(c, p);
        if (k === 'none' || k === 'ours') return c;
        if (p === 'color' && solid) return SHEET;
        // Dark text without its own fill sat on an accent badge, which is now ink.
        if (k === 'dark') return p === 'color' && !bgs.length ? SHEET : p === 'color' ? INK : FORM;
        return k === 'grey' ? PENCIL : k === 'green' ? LIVE : k === 'red' ? OVER : k === 'tint' ? (p === 'color' ? PENCIL : RULE) : INK;
      });
    } else if (LINE_PROPS.test(p)) {
      d.val = d.val.replace(COLOR, (c) => { const k = kind(c); return k === null ? unknown(c, p) : k === 'none' || k === 'ours' ? c : RULE; });
    } else if (/^background(-color|-image)?$/.test(p)) {
      const ks = colours.map(kind);
      if (ks.includes(null)) { colours.forEach((c, i) => ks[i] === null && unknown(c, p)); continue; }
      if (ks.every((k) => k === 'none' || k === 'ours')) continue;
      if (/url\(/.test(d.val)) { unknown(d.val.slice(0, 60), p); continue; }
      const fill = solid ? INK : ks.every((k) => k === 'light') ? SHEET : ks.every((k) => k === 'grey') ? PENCIL : FORM;
      if (/gradient\(/.test(d.val)) { d.prop = 'background'; d.val = fill + imp; } else d.val = d.val.replace(COLOR, fill);
    } else if (p.startsWith('--')) {
      d.val = d.val.replace(COLOR, (c) => { const k = kind(c); return k === null ? unknown(c, p) : k === 'none' || k === 'ours' ? c : k === 'dark' || k === 'tint' ? FORM : k === 'grey' ? PENCIL : INK; });
    } else colours.forEach((c) => unknown(c, p));
  }
  // A button that only had a fill still needs readable text.
  let out = parsed.filter((d) => !d.drop).map((d) => (d.prop ? d.lead + d.prop + d.sep + d.val + d.tail : d.raw)).join(';');
  if (solid && !/:(hover|focus|active)/.test(ctx.selector || '') && !parsed.some((d) => (d.prop || '').toLowerCase() === 'color')) {
    out = out.replace(/;?(\s*)$/, `;color:${SHEET}$1`);
  }
  return out;
}

const sheet = (css, ctx) => css.replace(/([^{}]*)\{([^{}]*)\}/g, (all, sel, body) => `${sel}{${block(body, { ...ctx, selector: sel })}}`);

function html(src, ctx) {
  if (/<meta http-equiv="refresh"/i.test(src)) return src;
  let out = src
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (a, o, css, c) => o + sheet(css, ctx) + c)
    .replace(/\bstyle="([^"]*)"/g, (a, css) => `style="${block(css, { ...ctx, selector: 'style=""' }).replace(/"/g, '&quot;')}"`)
    .replace(/\b(fill|stroke|stop-color)="(#[0-9a-fA-F]{3,8})"/g, (a, p, c) => {
      const k = kind(c);
      if (k === null) { ctx.unknown.push(`${ctx.file}: ${p}="${c}"`); return a; }
      return `${p}="${k === 'ours' ? c : k === 'grey' ? '#4A5A53' : k === 'dark' ? '#E4F0EA' : k === 'green' ? '#1C6B4F' : k === 'red' ? '#B3261E' : '#10231C'}"`;
    });
  const tag = (out.match(/<html\b[^>]*>/i) || [''])[0];
  if (tag && !/\bcq-light\b/.test(tag)) {
    const bare = tag.replace(/\bcq-dark\b\s*/, '').replace(/ class="\s*"/, '');
    out = out.replace(tag, /class="/.test(bare) ? bare.replace('class="', 'class="cq-light ') : bare.replace(/>$/, ' class="cq-light">'));
  }
  out = out.replace(/(<meta name="theme-color" content=")[^"]*"/, '$1#FFFFFF"')
    .replace(/\n?[ \t]*<script src="\/src\/mascot-loader\.js[^>]*><\/script>/g, '')
    .replace(/<link [^>]*fonts\.googleapis\.com\/css2\?family=(?!Atkinson)[^>]*>\n?[ \t]*/g, '');
  return bumpVersions(ensureHead(out));
}

function collect(t, out = []) {
  if (fs.statSync(t).isFile()) { if (/\.(html|css)$/.test(t)) out.push(t); return out; }
  for (const e of fs.readdirSync(t)) if (e !== 'node_modules' && !e.startsWith('.')) collect(path.join(t, e), out);
  return out;
}

function main() {
  const flags = new Set(process.argv.slice(2).filter((a) => a.startsWith('--')));
  const targets = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((a) => path.resolve(a));
  if (!targets.length || targets.some((t) => !fs.existsSync(t))) { console.error('Usage: node scripts/retheme.js <file or folder> …  [--check] [--strict]'); process.exit(1); }
  const unknown = [];
  let changed = 0;
  const files = [...new Set(targets.flatMap((t) => collect(t)))];
  for (const f of files) {
    const ctx = { file: path.relative(process.cwd(), f), unknown };
    const src = fs.readFileSync(f, 'utf8');
    const out = f.endsWith('.css') ? sheet(src, ctx) : html(src, ctx);
    if (out !== src) { changed++; if (!flags.has('--check')) fs.writeFileSync(f, out); }
  }
  console.log(`retheme: ${files.length} files, ${changed} ${flags.has('--check') ? 'would change' : 'changed'}, ${unknown.length} unknown colours`);
  const seen = new Map();
  for (const u of unknown) { const k = u.replace(/^[^:]*: /, ''); seen.set(k, [...(seen.get(k) || []), u.split(': ')[0]]); }
  for (const [k, fs_] of seen) console.log(`  unknown  ${k}  (${fs_.length}x, first in ${fs_[0]})`);
  if (flags.has('--strict') && unknown.length) process.exit(1);
}

module.exports = { block, sheet, html, kind };
if (require.main === module) main();
