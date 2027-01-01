#!/usr/bin/env node
/**
 * scripts/how-long-pictures.js — the two pictures of /how-long/, drawn from data/how-long.json:
 * the chart people can download (1200 × 1400 PNG at double size) and the sharing picture (1200 × 630 JPG).
 *
 *   node scripts/how-long-pictures.js        run it after changing the data or how-long.css
 *
 * Needs google-chrome and ffmpeg on the computer; the deploy does not run it.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const S = require('./lib/story-pages.js');
const { TITLE, load, chart } = require('./lib/how-long.js');
const { FONT_LINK } = require('./lib/chrome.js');

const ROOT = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(ROOT, 'src/styles/how-long.css'), 'utf8');
const by = new Map(S.load().stories.map((s) => [s.slug, s]));
const d = load();
const base = `*{box-sizing:border-box}body{margin:0;font-family:"Hanken Grotesk",sans-serif;-webkit-font-smoothing:antialiased;color:#1B1E24}h1{margin:0;font-weight:600;letter-spacing:-.045em;line-height:1}`;
const doc = (style, body) => `<!doctype html><meta charset="utf-8">${FONT_LINK.replace('display=swap', 'display=block')}<style>${css}${base}${style}</style>${body}`;

const big = doc(`body{width:1200px;height:1400px;padding:56px 64px 0;background:#fff}h1{font-size:62px}h2{margin:30px 0 0;font-size:28px;font-weight:600;letter-spacing:-.02em}
.hl{margin:12px 0 0}.hl li{padding:5px 0;grid-template-columns:340px minmax(0,1fr)}.hl li p{font-size:19px;line-height:1.25}.hl li b{font-size:17px}.hl-axis{left:368px;font-size:16px}
.scale{margin:14px 0 0;font-size:17px;color:#5A6170}footer{position:absolute;left:64px;right:64px;top:1336px;display:flex;justify-content:space-between;font-size:20px}footer b{font-weight:600}`,
`<h1>${TITLE}</h1><h2>How fast it went wrong</h2>${chart(d.broke, 'hl-broke', by, false)}<h2>How long until it was over</h2>${chart(d.over, 'hl-over', by, false)}<p class="scale">Each mark on the scale is many times longer than the one before it.</p><footer><b>Zero Day Stories</b><span>Sources: zerodaystories.com/how-long</span></footer>`);

const card = doc(`body{position:relative;width:1200px;height:630px;padding:60px 64px;background:#1B1E24;color:#fff}h1{font-size:88px}
i{display:block;height:44px;border-radius:12px}p{display:flex;align-items:center;gap:22px;margin:0 0 18px;font-size:34px;font-weight:600;letter-spacing:-.02em}section{margin-top:52px}
b{position:absolute;left:64px;bottom:48px;font-size:30px;font-weight:600;letter-spacing:-.02em}`,
`<h1>${TITLE.replace(', ', ',<br>')}</h1><section><p><i style="width:14px;background:#FFC53D"></i>to delete 300 GB</p><p><i style="width:720px;background:#F4F5F7"></i>to get the site back</p></section><b>Zero Day Stories</b>`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-hl-'));
const shoot = (name, html, w, h, scale) => {
  fs.writeFileSync(path.join(tmp, `${name}.html`), html);
  execFileSync('google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', `--force-device-scale-factor=${scale}`, `--user-data-dir=${tmp}/p`,
    `--window-size=${w},${h}`, '--virtual-time-budget=10000', `--screenshot=${tmp}/${name}.png`, `file://${tmp}/${name}.html`], { stdio: 'ignore', timeout: 60000 });
  return `${tmp}/${name}.png`;
};
try {
  fs.mkdirSync(path.join(ROOT, 'src/assets/how-long'), { recursive: true });
  fs.copyFileSync(shoot('chart', big, 1200, 1400, 2), path.join(ROOT, 'src/assets/how-long/how-long-chart.png'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', shoot('card', card, 1200, 630, 1), '-q:v', '3', path.join(ROOT, 'src/assets/og/stories/how-long.jpg')]);
  console.log('how-long-pictures: 2 pictures');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
