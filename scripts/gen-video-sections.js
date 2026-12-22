#!/usr/bin/env node
/**
 * scripts/gen-video-sections.js — writes the "video block of data/videos.json into
 * each page it lists (learning/<key>/index.html, `home` = index.html), plus the YouTube /
 * Instagram / Facebook links in the homepage footer.
 *
 * The block is plain HTML: posters served from assets/video-posters, links to YouTube. Nothing
 * from YouTube loads until a click (src/cq-videos.js swaps the poster for the player), so a page
 * with 15 videos costs ~15 small lazy images, not 15 MB of embeds. The homepage shows two Shorts.
 *
 * A video whose `live` time is still ahead ships `hidden`; cq-videos.js reveals it in the browser
 * once the time has passed. Re-run after editing data/videos.json (idempotent):
 *   node scripts/gen-video-sections.js
 */
const fs = require('fs');
const path = require('path');
const { VERSION } = require('./lib/chrome.js');

const ROOT = path.resolve(__dirname, '..');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/videos.json'), 'utf8'));
const NOW = new Date().toISOString();
const START = '<!-- cq-videos:start -->';
const END = '<!-- cq-videos:end -->';

const PAGES = {
  home: { file: 'index.html', maxShorts: 2 },
  'terraform-associate': { heading: 'Terraform on video', sub: 'The podcast episodes were made for exam 003, the version before 004.', maxLongs: 4 },
  'aws-saa-c03': { heading: 'AWS on video', sub: 'The podcast series and the stories behind AWS.', maxLongs: 4 },
  'aws-cloud-practitioner': { heading: 'AWS on video', sub: 'The podcast series, AWS vs Azure and the stories behind AWS.', maxLongs: 4 },
  'az-900-fundamentals': { heading: 'Azure on video', sub: 'One AZ-900 question and the AWS vs Azure explainer.' },
  'ccna-fundamentals': { heading: 'Networking on video', sub: 'DNS, VLANs and the outage that took Meta offline.' },
  'comptia-security-plus': { heading: 'Security on video', sub: 'WannaCry, ILOVEYOU, RSA and password cracking.', maxLongs: 4 },
  'comptia-pentest-plus': { heading: 'Pentesting on video', sub: 'Tools and attacks in short videos.' },
  'kubernetes-cka': { heading: 'Kubernetes on video', sub: 'Terraform meets Kubernetes, and the KCNA podcast series.' },
  'kubernetes-ckad': { heading: 'Kubernetes on video', sub: 'The KCNA podcast series, episode by episode.' },
};

const ICONS = {
  youtube: '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/>',
  instagram: '<path d="M12 2.2c3.2 0 3.6 0 4.8.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8C2.4 3.9 3.9 2.4 7.2 2.3 8.4 2.2 8.8 2.2 12 2.2zM12 0C8.7 0 8.3 0 7.1.1 2.7.3.3 2.7.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.2 4.4 2.6 6.8 7 7 1.2.1 1.6.1 4.9.1s3.7 0 4.9-.1c4.4-.2 6.8-2.6 7-7 .1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.2-4.4-2.6-6.8-7-7C15.7 0 15.3 0 12 0zm0 5.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9z"/>',
  facebook: '<path d="M24 12.1C24 5.4 18.6 0 12 0S0 5.4 0 12.1c0 6 4.4 11 10.1 11.9v-8.4h-3v-3.5h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v2.9h-1.5c-1.5 0-2 .9-2 1.9v2.3h3.3l-.5 3.5h-2.8V24C19.6 23.1 24 18.1 24 12.1z"/>',
};

const esc = (s) => String(s).replace(/&(?!amp;|#)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (k, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[k]}</svg>`;
const watchUrl = (v) => (v.kind === 'short' ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`);
const isLive = (v) => v.live <= NOW;

function card(v, hide) {
  const short = v.kind === 'short';
  const [w, h] = short ? [360, 640] : [640, 360];
  return `<figure class="cqv-card${short ? ' cqv-short' : ''}" data-live="${v.live}"${hide ? ' hidden' : ''}>
          <a class="cqv-thumb" href="${watchUrl(v)}" data-yt="${v.id}" target="_blank" rel="noopener" aria-label="Play: ${esc(v.title)}">
            <img src="/assets/video-posters/${v.poster || v.id}.webp" alt="" width="${w}" height="${h}" loading="lazy" decoding="async" />
            <span class="cqv-play" aria-hidden="true"></span>
          </a>
          <figcaption>${esc(v.title)}</figcaption>
        </figure>`;
}

// Live items first take the visible slots; scheduled ones wait hidden behind them. `max` is
// re-applied in the browser when a scheduled video goes live (data-max on the grid).
function grid(list, cls, max) {
  if (list.length === 0) return '';
  let shown = 0;
  const cards = list.map((v) => {
    const show = isLive(v) && (!max || shown < max);
    if (show) shown++;
    return card(v, !show);
  });
  return `<div class="cqv-grid ${cls}"${max ? ` data-max="${max}"` : ''}${shown === 0 ? ' hidden' : ''}>
        ${cards.join('\n        ')}
      </div>`;
}

function moreGrid(list, cls, max) {
  // Beyond `max`, the rest of a long series sits in a closed <details>: its lazy images never load
  // unless someone opens it.
  const live = list.filter(isLive);
  if (!max || live.length <= max) return grid(list, cls);
  const first = live.slice(0, max);
  const rest = list.filter((v) => !first.includes(v));
  return `${grid(first, cls)}
      <details class="cqv-more">
        <summary>All ${live.length} episodes</summary>
        ${grid(rest, cls)}
      </details>`;
}

// Podcast uploads share the show cover as thumbnail, so a grid of them is the same picture N
// times: they get a numbered text list instead (zero image bytes), the player opening inline.
function episodes(list, max) {
  if (list.length === 0) return '';
  const row = (v) => `<li class="cqv-ep" data-live="${v.live}"${isLive(v) ? '' : ' hidden'}>
          <a class="cqv-ep-link" href="${watchUrl(v)}" data-yt="${v.id}" target="_blank" rel="noopener" aria-label="Play: ${esc(v.title)}">
            <span class="cqv-ep-play" aria-hidden="true"></span>
            <span class="cqv-ep-title">${esc(v.title)}</span>
          </a>
        </li>`;
  const live = list.filter(isLive);
  const head = live.slice(0, max);
  const rest = list.filter((v) => !head.includes(v));
  const ol = (items) => `<ol class="cqv-eps">
        ${items.map(row).join('\n        ')}
      </ol>`;
  if (rest.length === 0) return ol(list);
  return `${ol(head)}
      <details class="cqv-more">
        <summary>All ${live.length} episodes</summary>
        ${ol(rest)}
      </details>`;
}

function block(key) {
  const cfg = PAGES[key];
  const videos = DATA.videos.filter((v) => v.pages.includes(key));
  const playlists = DATA.playlists.filter((p) => p.pages.includes(key));
  const longs = videos.filter((v) => v.kind === 'long');
  const eps = videos.filter((v) => v.kind === 'episode');
  const shorts = videos.filter((v) => v.kind === 'short');
  const home = key === 'home';
  // Structured data only for what the page shows: the homepage has two Shorts.
  const shownLive = home ? shorts.filter(isLive).slice(0, cfg.maxShorts) : videos.filter(isLive);
  const ld = shownLive.map((v) => ({
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: v.title,
    description: `${v.title}. A CertQuests video for IT certification candidates.`,
    thumbnailUrl: `https://certquests.com/assets/video-posters/${v.poster || v.id}.webp`,
    uploadDate: v.live,
    embedUrl: `https://www.youtube.com/embed/${v.id}`,
    url: watchUrl(v),
  }));
  const youtube = `<a href="${DATA.social.find((x) => x.key === 'youtube').href}" target="_blank" rel="me noopener">CertQuests on YouTube</a>`;
  const css = `<link rel="stylesheet" href="/src/styles/videos.css?v=${VERSION}" />`;
  const tail = `${ld.length ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n  ` : ''}<script src="/src/cq-videos.js?v=${VERSION}" defer></script>
  ${END}`;
  if (home) {
    return `${START}
  ${css}
  <section class="cqv cqv-home" id="videos" aria-labelledby="cqv-h">
    <div class="wrap split">
      <div>
        <h2 id="cqv-h">Watch</h2>
        <p>Tech stories and exam tips. ${youtube}</p>
      </div>
      <div class="split-main">
      ${grid(shorts, 'cqv-grid-short', cfg.maxShorts)}
      </div>
    </div>
  </section>
  ${tail}`;
  }
  const lists = playlists.length
    ? `<p>Full playlists: ${playlists.map((p) => `<a href="https://www.youtube.com/playlist?list=${p.id}" target="_blank" rel="noopener">${esc(p.title)}</a>`).join(', ')}.</p>`
    : '';
  const body = [
    moreGrid(longs, 'cqv-grid-long', cfg.maxLongs),
    grid(shorts, 'cqv-grid-short'),
    episodes(eps, cfg.maxEps || 5),
    lists,
  ].filter(Boolean).join('\n      ');
  return `${START}
  ${css}
  <section class="cqv" aria-labelledby="cqv-h">
      <h2 id="cqv-h">${cfg.heading}</h2>
      <p>${cfg.sub} ${youtube}</p>
      ${body}
  </section>
  ${tail}`;
}

/** Replaces the marked block. The markers must be there: the page generators write them. */
function inject(file, name, html) {
  const s = fs.readFileSync(file, 'utf8');
  const i = s.indexOf(`<!-- ${name}:start -->`);
  const endMark = `<!-- ${name}:end -->`;
  const j = s.indexOf(endMark, i);
  if (i < 0 || j < 0) throw new Error(`${path.relative(ROOT, file)}: no ${name} markers`);
  const out = s.slice(0, i) + html + s.slice(j + endMark.length);
  if (out !== s) fs.writeFileSync(file, out);
  console.log(`  ${path.relative(ROOT, file)} ${name}${out === s ? '' : ' updated'}`);
}

for (const key of Object.keys(PAGES)) inject(path.join(ROOT, PAGES[key].file || `learning/${key}/index.html`), 'cq-videos', block(key));

// Homepage footer: the accounts of CertQuests.
const links = DATA.social
  .filter((x) => ICONS[x.key])
  .map((x) => `<a href="${x.href}" target="_blank" rel="me noopener">${icon(x.key, 20)} <span>${x.label}</span></a>`)
  .join('\n        ');
inject(path.join(ROOT, 'index.html'), 'cq-social', `<!-- cq-social:start -->\n        ${links}\n        <!-- cq-social:end -->`);
