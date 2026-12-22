#!/usr/bin/env node
/**
 * scripts/gen-news-index.js — builds the Stories hub, news/index.html, from data/news.json.
 *
 *   node scripts/gen-news-index.js        (npm run gen-news-index)
 *
 * The deploy workflow runs it too, so the page always matches the feed. Two lists: outages
 * (category "outage") and everything else. A story that is noindex must not be in the feed.
 */
const fs = require('fs');
const path = require('path');
const { page, esc } = require('./lib/chrome.js');

const ROOT = path.resolve(__dirname, '..');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const time = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `<time datetime="${iso}">${d} ${MONTHS[m - 1]} ${y}</time>`; };

const HEAD = `  <style>
    .stories { max-width: 700px; margin: 0; padding: 0; list-style: none; }
    .stories li { padding: 18px 0; border-top: 1px solid var(--cq-rule); }
    .stories li:last-child { border-bottom: 1px solid var(--cq-rule); }
    .stories h3 { margin: 0 0 4px; font-size: 21px; line-height: 1.35; }
    .stories p { margin: 0; }
  </style>
`;

const item = (a) => `        <li>
          <h3><a href="${esc(a.url || `/news/${a.id}/`)}">${esc(a.title)}</a></h3>
          <p>${esc(a.excerpt || '')}</p>
          <p class="muted">${time(a.date)}</p>
        </li>`;

function render(articles) {
  const list = articles.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const section = (h, xs) => (xs.length ? `      <h2>${h}</h2>
      <ul class="stories">
${xs.map(item).join('\n')}
      </ul>` : '');
  const main = `    <div class="wrap">
      <h1>Stories</h1>
      <p class="lede">Real outages told from the companies' own reports, and short tips for everyday work.</p>
${section('Outages', list.filter((a) => a.category === 'outage'))}
${section('Tips', list.filter((a) => a.category !== 'outage'))}
      <p style="margin-top:32px">Looking for exam news? See <a href="/exam-changes/">exam changes and last dates</a>.</p>
    </div>`;
  return page({
    urlPath: '/news/', title: 'Stories: IT outages and short tips | CertQuests',
    description: 'How GitLab lost a database, how one typo stopped Amazon S3, how Facebook vanished from the internet, and short tips on Linux, Kubernetes, AWS and Terraform.',
    main, head: HEAD,
  });
}

function main() {
  const { articles } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/news.json'), 'utf8'));
  fs.writeFileSync(path.join(ROOT, 'news/index.html'), render(articles));
  console.log(`gen-news-index: ${articles.length} stories`);
}

module.exports = { render };
if (require.main === module) main();
