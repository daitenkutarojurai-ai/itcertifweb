#!/usr/bin/env node
/**
 * scripts/gen-video-sections.js — writes the "Watch & listen" block of data/videos.json into
 * each page it lists (learning/<key>/index.html, `home` = index.html), plus the YouTube /
 * Instagram / Facebook links in the homepage footer.
 *
 * The block is plain HTML: posters served from assets/video-posters, links to YouTube. Nothing
 * from YouTube loads until a click (src/cq-videos.js swaps the poster for the player), so a page
 * with 15 videos costs ~15 small lazy images, not 15 MB of embeds.
 *
 * A video whose `live` time is still ahead ships `hidden`; cq-videos.js reveals it in the browser
 * once the time has passed. Re-run after editing data/videos.json (idempotent):
 *   node scripts/gen-video-sections.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/videos.json'), 'utf8'));
const NOW = new Date().toISOString();
const START = '<!-- cq-videos:start -->';
const END = '<!-- cq-videos:end -->';

const PAGES = {
  home: { file: 'index.html', heading: 'Watch &amp; learn', sub: 'True tech stories and exam tips in under a minute, plus full episodes. New videos every week.', maxShorts: 4, maxLongs: 2, maxEps: 3 },
  'terraform-associate': { heading: 'Terraform Associate on YouTube', sub: 'The full video series: every exam objective, real disasters and the exam-day crash course.', maxLongs: 4 },
  'aws-saa-c03': { heading: 'SAA-C03 on YouTube', sub: 'The podcast series and the true stories behind AWS.', maxLongs: 4 },
  'aws-cloud-practitioner': { heading: 'Cloud Practitioner on YouTube', sub: 'The podcast series, AWS vs Azure and the stories behind AWS.', maxLongs: 4 },
  'az-900-fundamentals': { heading: 'AZ-900 in video', sub: 'Quick exam questions and the AWS vs Azure explainer.' },
  'ccna-fundamentals': { heading: 'Networking in video', sub: 'DNS, VLANs and the outage that took Meta offline, each in about a minute.' },
  'comptia-security-plus': { heading: 'Security+ in video', sub: 'The true stories behind the exam: WannaCry, ILOVEYOU, RSA and password cracking.', maxLongs: 4 },
  'comptia-pentest-plus': { heading: 'PenTest+ in video', sub: 'The tools and attacks you meet on the exam, in under a minute.' },
  'kubernetes-cka': { heading: 'Kubernetes on YouTube', sub: 'Terraform meets Kubernetes, and the full KCNA podcast series.' },
  'kubernetes-ckad': { heading: 'Kubernetes on YouTube', sub: 'The full KCNA podcast series: cloud-native basics, episode by episode.' },
};

const ICONS = {
  youtube: '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/>',
  instagram: '<path d="M12 2.2c3.2 0 3.6 0 4.8.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8C2.4 3.9 3.9 2.4 7.2 2.3 8.4 2.2 8.8 2.2 12 2.2zM12 0C8.7 0 8.3 0 7.1.1 2.7.3.3 2.7.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.2 4.4 2.6 6.8 7 7 1.2.1 1.6.1 4.9.1s3.7 0 4.9-.1c4.4-.2 6.8-2.6 7-7 .1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.2-4.4-2.6-6.8-7-7C15.7 0 15.3 0 12 0zm0 5.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9z"/>',
  facebook: '<path d="M24 12.1C24 5.4 18.6 0 12 0S0 5.4 0 12.1c0 6 4.4 11 10.1 11.9v-8.4h-3v-3.5h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v2.9h-1.5c-1.5 0-2 .9-2 1.9v2.3h3.3l-.5 3.5h-2.8V24C19.6 23.1 24 18.1 24 12.1z"/>',
  spotify: '<path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.7 0 12 0zm5.5 17.3c-.2.4-.7.5-1 .2-2.8-1.7-6.4-2.1-10.6-1.1-.4.1-.8-.2-.9-.5-.1-.4.2-.8.5-.9 4.6-1 8.5-.6 11.6 1.3.4.2.5.7.4 1zm1.5-3.3c-.3.4-.8.6-1.3.3-3.2-2-8.2-2.6-11.9-1.4-.5.1-1-.1-1.1-.6-.1-.5.1-1 .6-1.1 4.3-1.3 9.7-.7 13.4 1.6.4.2.5.8.3 1.2zm.1-3.4C15.2 8.4 8.8 8.2 5.2 9.3c-.6.2-1.2-.2-1.4-.7-.2-.6.2-1.2.7-1.4 4.3-1.3 11.3-1 15.7 1.6.5.3.7 1 .4 1.6-.3.4-1 .6-1.5.2z"/>',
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
            <img src="/assets/video-posters/${v.id}.webp" alt="" width="${w}" height="${h}" loading="lazy" decoding="async" />
            <span class="cqv-badge">${short ? 'Short' : 'Video'}</span>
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
            <span class="cqv-ep-tag">Episode</span>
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
  const ld = videos.filter(isLive).map((v) => ({
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: v.title,
    description: `${v.title}. A CertQuests video for IT certification candidates.`,
    thumbnailUrl: `https://certquests.com/assets/video-posters/${v.id}.webp`,
    uploadDate: v.live,
    embedUrl: `https://www.youtube.com/embed/${v.id}`,
    url: watchUrl(v),
  }));
  const follow = DATA.social
    .filter((s) => home || s.key !== 'spotify')
    .map((s) => `<a href="${s.href}" target="_blank" rel="me noopener" class="cqv-follow-link" aria-label="CertQuests on ${s.label}">${icon(s.key)}<span>${s.label}</span></a>`)
    .join('\n          ');
  const lists = playlists.length
    ? `<div class="cqv-playlists">
        ${playlists
          .map((p) => `<a class="cqv-playlist" href="https://www.youtube.com/playlist?list=${p.id}" target="_blank" rel="noopener">
          <span class="cqv-playlist-icon">${icon('youtube', 22)}</span>
          <span><span class="cqv-playlist-kicker">Full podcast series</span><span class="cqv-playlist-title">${esc(p.title)}</span></span>
          <span class="cqv-playlist-go" aria-hidden="true">&rarr;</span>
        </a>`)
          .join('\n        ')}
      </div>`
    : '';
  const body = [
    home ? grid(longs, 'cqv-grid-long', cfg.maxLongs) : moreGrid(longs, 'cqv-grid-long', cfg.maxLongs),
    grid(shorts, 'cqv-grid-short', cfg.maxShorts),
    episodes(eps, cfg.maxEps || 5),
    lists,
  ].filter(Boolean).join('\n      ');
  const wrapOpen = home ? '<section class="landing-section cqv cqv-home" id="videos" aria-labelledby="cqv-h">\n    <div class="cqv-inner">' : '<section class="cqv" aria-labelledby="cqv-h">';
  const wrapClose = home ? '    </div>\n  </section>' : '</section>';
  return `${START}
  <link rel="stylesheet" href="/src/styles/videos.css?v=1" />
  ${wrapOpen}
      <div class="cqv-head">
        <div>
          <p class="section-label">Watch &amp; listen</p>
          <h2 class="section-title" id="cqv-h">${cfg.heading}</h2>
          <p class="section-sub">${cfg.sub}</p>
        </div>
        <div class="cqv-follow">
          ${follow}
        </div>
      </div>
      ${body}
  ${wrapClose}
  ${ld.length ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
  <script src="/src/cq-videos.js?v=1" defer></script>
  ${END}`;
}

function inject(file, html, anchors) {
  let s = fs.readFileSync(file, 'utf8');
  const i = s.indexOf(START);
  if (i !== -1) {
    const j = s.indexOf(END, i) + END.length;
    s = s.slice(0, i) + html + s.slice(j);
  } else {
    const anchor = anchors.find((a) => s.includes(a));
    if (!anchor) throw new Error(`${file}: no anchor`);
    s = s.replace(anchor, `${html}\n\n    ${anchor}`);
  }
  fs.writeFileSync(file, s);
}

for (const key of Object.keys(PAGES)) {
  const file = path.join(ROOT, PAGES[key].file || `learning/${key}/index.html`);
  const anchors = key === 'home'
    ? ['<!-- ═══ Podcast section ═══ -->']
    : ['<!-- Quiz CTA Banner -->', '<div class="quiz-cta-banner">', '</article>'];
  inject(file, block(key), anchors);
  console.log(`  ${path.relative(ROOT, file)}`);
}

// Homepage footer: the brand accounts next to the author's links.
const FS = '<!-- cq-social:start -->';
const FE = '<!-- cq-social:end -->';
const home = path.join(ROOT, 'index.html');
let s = fs.readFileSync(home, 'utf8');
const links = DATA.social
  .filter((x) => x.key !== 'spotify')
  .map((x) => `<a href="${x.href}" target="_blank" rel="me noopener" class="footer-social-link" aria-label="CertQuests on ${x.label}" title="CertQuests on ${x.label}">
          ${icon(x.key)}
          <span>${x.label}</span>
        </a>`)
  .join('\n        ');
const footer = `${FS}\n        ${links}\n        ${FE}`;
if (s.includes(FS)) s = s.slice(0, s.indexOf(FS)) + footer + s.slice(s.indexOf(FE) + FE.length);
else s = s.replace('<div class="web-footer-social" aria-label="Author social links">', `<div class="web-footer-social" aria-label="Social links">\n        ${footer}`);
fs.writeFileSync(home, s);
console.log('  index.html footer');
