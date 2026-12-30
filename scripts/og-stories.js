#!/usr/bin/env node
/**
 * scripts/og-stories.js — the pictures shown when a page is shared: 1200 × 630 JPG files in
 * src/assets/og/stories/, one per story plus home, stories, daily and password.
 *
 *   node scripts/og-stories.js        run it after changing a story's picture, `small` or `big`
 *
 * Needs google-chrome and ffmpeg on the computer; the deploy does not run it. All cards are drawn
 * on one tall page, photographed once and cut apart.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const S = require('./lib/story-pages.js');
const { esc } = require('./lib/chrome.js');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'src/assets/og/stories');
const W = 1200;
const H = 630;
const pic = (slug) => `file://${ROOT}/src/assets/stories/${slug}.webp`;

const { stories } = S.load();
const by = new Map(stories.map((s) => [s.slug, s]));
const card = (sea, slug, big, small) => `<section style="--sea:${sea}"><img src="${pic(slug)}" alt=""><div><h1>${esc(big)}</h1><p>${esc(small)}</p></div><b>Zero Day Stories</b></section>`;
const row = (r) => `<tr><th>${esc(r.p)}</th><td>${r.bad}</td></tr>`;

const cards = [
  ...stories.map((s) => [s.slug, card(s.sea, s.slug, s.small, s.big)]),
  ['home', `<section class="home" style="--sea:#1B1E24"><img src="file://${ROOT}/src/assets/hero/dominoes-wide.webp" alt=""><div><h1>Small mistakes that broke the internet.</h1></div><b>Zero Day Stories</b></section>`],
  ['stories', card(by.get('crowdstrike-outage').sea, 'crowdstrike-outage', 'It started with something tiny', `${stories.length} famous hacks, outages and bugs you can try yourself.`)],
  ['daily', `<section class="daily" style="--sea:#1B1E24"><span>${['iloveyou', 'heartbleed', 'left-pad-broke-the-internet', 'mirai', 'facebook-bgp-outage-2021'].map((x) => `<img src="${pic(x)}" alt="">`).join('')}</span><div><h1>Daily five</h1><p>Five hacks, outages and bugs. Which came first?</p></div><b>Zero Day Stories</b></section>`],
  ['password', `<section class="pw" style="--sea:#FFE7AB"><div><h1>How long would your password last?</h1></div><table>${S.exampleRows(['P@ssw0rd!', 'kV7#pq2Z', 'lamp river cactus monday violin']).map(row).join('')}</table><b>Zero Day Stories</b></section>`],
];

const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600&family=JetBrains+Mono&display=block"><style>
body{margin:0;font-family:"Hanken Grotesk",sans-serif;-webkit-font-smoothing:antialiased}
section{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:var(--sea);color:#fff}
section>img{position:absolute;top:0;right:0;width:800px;height:100%;object-fit:cover;object-position:50% 46%;-webkit-mask:linear-gradient(90deg,transparent,#000 34%)}
div{position:absolute;left:64px;top:60px;width:560px}
h1{margin:0;font-size:84px;font-weight:600;line-height:1;letter-spacing:-.045em;text-wrap:balance}
p{margin:22px 0 0;max-width:500px;font-size:36px;line-height:1.25;letter-spacing:-.015em;color:#D9DCE3;text-wrap:pretty}
b{position:absolute;left:64px;bottom:52px;font-size:30px;font-weight:600;letter-spacing:-.02em}
.home>img{width:100%;-webkit-mask:none}
.daily span{position:absolute;top:64px;left:64px;right:64px;display:flex;gap:28px}
.daily span::before{content:"";position:absolute;top:50%;left:0;right:0;height:3px;background:#C3C9D4}
.daily span img{position:relative;width:192px;height:192px;object-fit:cover;border:7px solid #1B1E24;border-radius:50%;box-sizing:border-box}
.daily div{top:300px;width:1000px}.daily p{max-width:900px}
.pw{color:#1B1E24}.pw div{width:1000px}.pw h1{font-size:76px}
.pw table{position:absolute;left:64px;top:262px;width:1072px;border-collapse:collapse;font-size:34px}
.pw :is(th,td){padding:17px 0;border-bottom:2px solid rgba(27, 30, 36,.18);text-align:left;font-weight:600}
.pw th{font:400 30px "JetBrains Mono",monospace}.pw td{text-align:right}
</style>${cards.map(([, c]) => c).join('\n')}`;

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-og-'));
try {
  fs.writeFileSync(path.join(tmp, 'all.html'), html);
  execFileSync('google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1',
    `--user-data-dir=${tmp}/p`, `--window-size=${W},${H * cards.length}`, '--virtual-time-budget=15000', `--screenshot=${tmp}/all.png`, `file://${tmp}/all.html`], { stdio: 'ignore', timeout: 170000 });
  // One ffmpeg call with many outputs: the tall picture is decoded once.
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${tmp}/all.png`,
    ...cards.flatMap(([name], i) => ['-vf', `crop=${W}:${H}:0:${H * i}`, '-q:v', '3', path.join(OUT, `${name}.jpg`)])]);
  console.log(`og-stories: ${cards.length} pictures`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
