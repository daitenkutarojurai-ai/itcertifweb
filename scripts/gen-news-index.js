#!/usr/bin/env node
/**
 * scripts/gen-news-index.js — builds the Tips page, news/index.html, from data/news.json.
 *
 *   node scripts/gen-news-index.js        (npm run gen-news-index)
 *
 * The deploy workflow runs it too, so the page always matches the feed. The outages in the feed
 * (category "outage") are stories: they keep their address under /news/, but /stories/ lists
 * them (scripts/gen-stories.js). A tip that is noindex must not be in the feed.
 */
const fs = require('fs');
const path = require('path');
const { page, esc } = require('./lib/chrome.js');

const ROOT = path.resolve(__dirname, '..');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const time = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `<time datetime="${iso}">${d} ${MONTHS[m - 1]} ${y}</time>`; };

const HEAD = `  <style>
    .cq-light .wrap > .stories { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 20px; max-width: none; margin: 0; padding: 0; list-style: none; }
    .stories li { position: relative; display: flex; flex-direction: column; padding: 26px 28px; border: 1px solid var(--cq-rule); border-radius: 20px; transition: border-color .15s, box-shadow .2s; }
    .stories li:hover { border-color: var(--cq-edge); box-shadow: var(--lift-2); }
    .stories h2 { margin: 0 0 10px; font-size: 22px; font-weight: 600; line-height: 1.25; }
    .stories h2 a::after { content: ''; position: absolute; inset: 0; border-radius: 20px; }
    .stories p { margin: 0 0 18px; color: var(--cq-pencil); font-size: 16px; }
    .stories .muted { margin: auto 0 0; }
  </style>
`;

const item = (a) => `        <li>
          <h2><a href="${esc(a.url || `/news/${a.id}/`)}">${esc(a.title)}</a></h2>
          <p>${esc(a.excerpt || '')}</p>
          <p class="muted">${time(a.date)}</p>
        </li>`;

function render(articles) {
  const list = articles.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const main = `    <div class="wrap">
      <h1>Tips for everyday work</h1>
      <p class="lede">Short guides for people who work with Linux, Kubernetes, AWS and Terraform.</p>
      <ul class="stories">
${list.filter((a) => a.category !== 'outage').map(item).join('\n')}
      </ul>
      <p style="margin-top:32px">Looking for the outages and hacks? They are in <a href="/stories/">Stories</a>. For exam news, see <a href="/exam-changes/">exam changes and last dates</a>.</p>
    </div>`;
  return page({
    urlPath: '/news/', title: 'Tips for Linux, Kubernetes, AWS and Terraform | Zero Day Stories',
    description: 'Short guides for everyday IT work: Linux commands, kubectl, Dockerfiles, unused AWS resources, Terraform features, BGP and how to study. Free to read.',
    main, head: HEAD,
  });
}

function main() {
  const { articles } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/news.json'), 'utf8'));
  fs.writeFileSync(path.join(ROOT, 'news/index.html'), render(articles));
  console.log(`gen-news-index: ${articles.length} entries`);
}

module.exports = { render };
if (require.main === module) main();
