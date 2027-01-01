/**
 * scripts/lib/story-pages.js — the pages of the stories: hub, story, daily game and password test.
 * Used by gen-stories.js, home-page.js and the tests. All words about a story live in data/stories.json.
 */
const fs = require('fs');
const path = require('path');
const { VERSION, page, esc } = require('./chrome.js');
const { pick } = require('../../src/daily-five.js');
const { score, times } = require('../../src/password-score.js');

const ROOT = path.resolve(__dirname, '../..');
const SITE = 'https://zerodaystories.com';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CSS = `  <link rel="stylesheet" href="/src/styles/stories.css?v=${VERSION}" />\n`;
const FEED = '  <link rel="alternate" type="application/rss+xml" title="Zero Day Stories" href="/stories/feed.xml" />\n';

const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const load = () => read('data/stories.json');
const urlOf = (s) => s.url || `/stories/${s.slug}/`;
const plain = (html) => String(html).replace(/<[^>]+>/g, '');
const year = (s) => s.date.slice(0, 4);
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
/** Text of the data file: only the few tags the note allows, everything else is escaped. */
const rich = (s) => esc(s).replace(/&lt;(\/?(?:code|strong))&gt;/g, '<$1>').replace(/&lt;span data-376&gt;/g, '<span data-376>').replace(/&lt;\/span&gt;/g, '</span>');
const img = (s, { small = true, lazy = true, alt = '' } = {}) => `<img src="/src/assets/stories/${s.slug}${small ? '-640' : ''}.webp" alt="${esc(alt)}" width="${small ? 640 : 1344}" height="${small ? 518 : 1088}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'} />`;

/** One story in a list. The small cause and the big result read as one sentence. */
function card(s, { tag = 'h3', cls = '', big = false } = {}) {
  return `<li class="sc${cls ? ` ${cls}` : ''}" data-kind="${s.kind}">
          <a href="${urlOf(s)}">
            ${img(s, { small: !big })}
            <${tag}>${esc(s.small)}</${tag}>
            <p>${esc(s.big)}</p>
          </a>
        </li>`;
}

function crumbs(list) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })),
  };
}

function videoBlock(id, videos, now) {
  const v = videos.find((x) => x.id === id);
  if (!v) throw new Error(`stories.json: video ${id} is not in data/videos.json`);
  return `        <div class="cqv story-video">
          <div class="cqv-grid cqv-grid-short"${v.live <= now ? '' : ' hidden'}>
            <figure class="cqv-card cqv-short" data-live="${v.live}"${v.live <= now ? '' : ' hidden'}>
              <a class="cqv-thumb" href="https://www.youtube.com/shorts/${v.id}" data-yt="${v.id}" target="_blank" rel="noopener" aria-label="Play: ${esc(v.title)}">
                <img src="/assets/video-posters/${v.poster || v.id}.webp" alt="" width="360" height="640" loading="lazy" decoding="async" />
                <span class="cqv-play" aria-hidden="true"></span>
              </a>
              <figcaption>${esc(v.title)}</figcaption>
            </figure>
          </div>
        </div>`;
}

function part(b) {
  const out = [`        <h2>${esc(b.h)}</h2>`];
  if (b.tl) out.push(`        <ol class="tl">\n${b.tl.map(([t, x]) => `          <li><strong>${esc(t)}</strong> <span>${rich(x)}</span></li>`).join('\n')}\n        </ol>`);
  for (const p of b.p || []) out.push(`        <p>${rich(p)}</p>`);
  if (b.ul) out.push(`        <ul>\n${b.ul.map((x) => `          <li>${rich(x)}</li>`).join('\n')}\n        </ul>`);
  return out.join('\n');
}

/** The stories on the chart of /how-long/ link to it. */
const HOW_LONG = read('data/how-long.json');
const CLOCK = new Set([...HOW_LONG.broke, ...HOW_LONG.over].map((r) => r.slug));

function storyPage(s, data, videos, now) {
  const url = urlOf(s);
  const by = new Map(data.stories.map((x) => [x.slug, x]));
  const next = s.next.map((n) => { if (!by.has(n)) throw new Error(`${s.slug}: next story ${n} does not exist`); return by.get(n); });
  const checked = s.checked || data.checked;
  const main = `    <section class="page-head story-head">
      <div class="story-art">${img(s, { small: false, lazy: false, alt: s.alt })}</div>
      <div class="wrap">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/stories/">Stories</a></nav>
        <h1>${esc(s.title)}</h1>
        <p class="lede">${rich(s.lede)}</p>
      </div>
    </section>

    <div class="wrap">
      <section class="demo on-paper" aria-labelledby="h-demo">
        <div class="demo-say">
          <h2 id="h-demo">${esc(s.demo.h)}</h2>
          <p>${rich(s.demo.p)}</p>
        </div>
        <div class="demo-stage" data-demo="${s.demo.id}"><p>${rich(s.demo.off)}</p></div>
      </section>

      <div class="story-cols">
      <article class="story">
${s.body.map(part).join('\n')}
        <h2>What to take from it</h2>
        <ul>
${s.take.map((x) => `          <li>${rich(x)}</li>`).join('\n')}
        </ul>
        <h2>Sources</h2>
        <ul class="src-list">
${s.sources.map(([n, u]) => `          <li>${u ? `<a href="${esc(u)}" rel="noopener">${esc(n)}</a>` : esc(n)}</li>`).join('\n')}
        </ul>
        <p class="muted">Checked against these sources on <time datetime="${checked}">${day(checked)}</time>.${s.published ? ` First published <time datetime="${s.published}">${day(s.published)}</time>.` : ''}</p>
      </article>
      <aside class="story-side" aria-label="In short">
        <dl class="story-facts">
${s.facts.map(([k, v]) => `          <div><dt>${esc(k)}</dt><dd>${rich(v)}</dd></div>`).join('\n')}
        </dl>
${s.video ? videoBlock(s.video, videos, now) : ''}
${CLOCK.has(s.slug) ? `        <p class="story-learn">How does it compare? <a href="/how-long/">${CLOCK.size} failures on one clock</a>.</p>\n` : ''}${s.learn ? `        <p class="story-learn">Studying for an exam? ${esc(s.learn[2])}: <a href="${s.learn[0]}">free ${esc(s.learn[1])}</a>.</p>` : ''}
      </aside>
      </div>
    </div>

    <section class="wrap story-next" aria-labelledby="h-next">
      <div class="sec-head"><h2 id="h-next">More small mistakes</h2><p class="more"><a href="/stories/">All stories</a></p></div>
      <ul class="scs">
        ${next.map((x) => card(x)).join('\n        ')}
      </ul>
    </section>`.replace(/\n\s*\n(?=\s*<\/aside>|\s*<p class="story-learn)/g, '\n');
  const image = `/src/assets/og/stories/${s.slug}.jpg`;
  return page({
    urlPath: url, title: `${s.seo} | Zero Day Stories`, description: s.desc, main, sea: s.sea,
    head: CSS + (s.video ? `  <link rel="stylesheet" href="/src/styles/videos.css?v=${VERSION}" />\n` : '') + FEED,
    ogImage: `${image}?v=1`, ogType: 'article',
    ld: [
      {
        '@context': 'https://schema.org', '@type': 'Article', headline: s.title, description: s.desc,
        image: [`${SITE}${image}`, `${SITE}/src/assets/stories/${s.slug}.webp`],
        datePublished: s.published || data.launched, dateModified: checked,
        author: { '@type': 'Organization', name: 'Zero Day Stories', url: `${SITE}/about/` },
        publisher: { '@type': 'Organization', name: 'Zero Day Stories', logo: { '@type': 'ImageObject', url: `${SITE}/src/assets/icons/favicon-512.png` } },
        mainEntityOfPage: SITE + url,
      },
      crumbs([['Home', '/'], ['Stories', '/stories/'], [s.title, url]]),
    ],
    scripts: `  <script src="/src/story-demos.js?v=${VERSION}" defer></script>\n${SECOND.has(s.demo.id) ? `  <script src="/src/story-demos-2.js?v=${VERSION}" defer></script>\n` : ''}${s.video ? `  <script src="/src/cq-videos.js?v=${VERSION}" defer></script>\n` : ''}`,
  });
}

/** The demos that live in the second file; a page loads it only when it needs one of them. */
const SECOND = new Set([...fs.readFileSync(path.join(ROOT, 'src/story-demos-2.js'), 'utf8').matchAll(/^  D\.(\w+) = /gm)].map((m) => m[1]));

function hubPage(data) {
  const list = data.stories;
  const main = `    <section class="page-head">
      <div class="wrap">
        <h1>Famous hacks, outages and bugs</h1>
        <p class="lede">Each one began with something tiny. Read how it happened, then try the mistake yourself.</p>
      </div>
    </section>
    <div class="wrap hub">
      <h2 class="sr-only">All stories</h2>
      <div class="chips" id="story-filter" role="group" aria-label="Show" hidden>
        <button type="button" aria-pressed="true" data-show="">All ${list.length}</button>
${Object.entries(data.kinds).map(([k, name]) => `        <button type="button" aria-pressed="false" data-show="${k}">${name}</button>`).join('\n')}
      </div>
      <ul class="scs" id="stories">
        ${list.map((s) => card(s)).join('\n        ')}
      </ul>
      <p class="hub-more">How long do they last? See <a href="/how-long/">${CLOCK.size} failures on one clock</a>. New stories arrive in the <a href="/stories/feed.xml">RSS feed</a>. Looking for commands and short how-tos? They are under <a href="/news/">tips</a>.</p>
    </div>`;
  return page({
    urlPath: '/stories/', title: 'Famous hacks, outages and bugs explained | Zero Day Stories',
    description: 'WannaCry, Stuxnet, CrowdStrike, Heartbleed, ILOVEYOU and more: what really happened, from the original reports, with a demo of every mistake you can try yourself.',
    main, head: CSS + FEED, ogImage: '/src/assets/og/stories/stories.jpg?v=1',
    ld: [
      { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Famous hacks, outages and bugs', itemListElement: list.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + urlOf(s), name: s.title })) },
      crumbs([['Home', '/'], ['Stories', '/stories/']]),
    ],
    scripts: `  <script src="/src/story-demos.js?v=${VERSION}" defer></script>\n`,
  });
}

/** The events of the daily game: every story with at least a month, plus the extra ones that have a source but no story. */
const events = (data) => data.stories.filter((s) => (s.when || s.date).length > 4).map((s) => ({ n: s.name, d: s.date, u: urlOf(s), i: s.slug, m: s.when ? 1 : 0 }))
  .concat(data.extra.map((e) => ({ n: e.name, d: e.date, u: e.url })));

function dailyPage(data) {
  const ev = events(data);
  const main = `    <section class="page-head daily">
      <div class="wrap">
        <h1>Daily five</h1>
        <p class="lede">Which came first? Put five hacks, outages and bugs in the right place on the timeline. Everybody gets the same five, with a new set every day.</p>
        <div class="df" id="df"><p>The game needs JavaScript. Without it, you can still read <a href="/stories/">all the stories</a>.</p></div>
      </div>
    </section>
    <div class="wrap reading">
      <h2>How to play</h2>
      <p>One event is already on the line. Take the next one and choose where it belongs: before, between or after. A wrong choice moves to its real place, so you can still use it for the next one.</p>
      <p>The events come from <a href="/stories/">our stories</a> and a few other famous outages. A new game starts at midnight UTC.</p>
    </div>`;
  return page({
    urlPath: '/daily/', title: 'Daily five: put the hacks and outages in order | Zero Day Stories',
    description: 'A free daily game. Put five famous hacks, outages and software bugs in the right order. The same five for everybody, a new set every day, no signup.',
    main, head: CSS, ogImage: '/src/assets/og/stories/daily.jpg?v=1',
    ld: [crumbs([['Home', '/'], ['Daily five', '/daily/']])],
    scripts: `  <script type="application/json" id="df-events">${JSON.stringify(ev).replace(/</g, '\\u003c')}</script>\n  <script src="/src/daily-five.js?v=${VERSION}" defer></script>\n`,
  });
}

/** Passwords shown as examples; the times come from the same code as the test. */
const EXAMPLES = ['monkey123', 'P@ssw0rd!', 'Summer2026', 'kV7#pq2Z', 'lamp river cactus monday violin'];
const exampleRows = (list = EXAMPLES) => list.map((p) => { const t = times(score(p).guesses); return { p, bad: t.fast, good: t.slow }; });

function passwordPage() {
  const main = `    <section class="page-head">
      <div class="wrap">
        <h1>How long would your password last?</h1>
        <p class="lede">Somebody has stolen the password list of a website. This is how long one graphics card needs to find yours.</p>
        <form class="pw on-paper" id="pw" autocomplete="off">
          <label for="pw-in">Type a password</label>
          <div class="pw-row">
            <input id="pw-in" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="100" aria-describedby="pw-safe" />
            <button type="button" class="btn btn-2" id="pw-eye" aria-pressed="false">Show</button>
          </div>
          <p class="muted" id="pw-safe">It stays in this page. Nothing is sent or saved. You can switch off your internet first and try it.</p>
          <div class="pw-out" id="pw-out" aria-live="polite" hidden></div>
        </form>
      </div>
    </section>
    <div class="wrap reading">
      <h2>Five passwords, two websites</h2>
      <p>A website should never store your password itself. It stores a scrambled version. How well it scrambles makes an enormous difference, and you cannot see it from outside.</p>
      <table class="list pw-table">
        <thead><tr><th scope="col">Password</th><th scope="col">Stored badly (MD5)</th><th scope="col">Stored well (bcrypt)</th></tr></thead>
        <tbody>
${exampleRows().map((r) => `          <tr><th scope="row"><code>${esc(r.p)}</code></th><td>${r.bad}</td><td>${r.good}</td></tr>`).join('\n')}
        </tbody>
      </table>
      <h2>What the test does</h2>
      <p>Attackers do not start with aaaaaaaa. They start with the passwords other people use, then words, names, dates and rows of keys, each with the usual changes: a capital letter first, a 1 or a ! at the end, @ instead of a. The test looks for the same patterns and counts how many guesses it would take, on average.</p>
      <p>It then divides that by the speed of one Nvidia RTX 4090 graphics card, <a href="https://gist.github.com/Chick3nman/32e662a5bb63bc4f51b847bb422222fd" rel="noopener">measured with the program hashcat</a>: 164 billion guesses per second for MD5, and 184,000 for bcrypt at its lowest usual setting. Somebody with ten cards is ten times faster.</p>
      <p>It is an estimate. If your password contains something personal, like the name of your dog, a person who knows you is faster than any graphics card.</p>
      <h2>What makes a password last</h2>
      <ul>
        <li>Length beats strange characters. Five or six words with nothing in common are long, and you can still remember them.</li>
        <li>Use a different one for every website. When one list is stolen, the same password is tried everywhere else, and then its strength does not matter.</li>
        <li>Let a password manager invent and remember them.</li>
        <li>Switch on a second step, such as a code or a key, for your email first. Whoever has your email can reset the rest.</li>
      </ul>
      <p>What happens when nobody changes the password at all: <a href="/stories/mirai/">how cameras with factory passwords hid Twitter and Netflix</a>.</p>
    </div>`;
  return page({
    urlPath: '/password/', title: 'How long would it take to crack my password? | Zero Day Stories',
    description: 'Type a password and see how long one graphics card needs to crack it, on a careless website and on a careful one. It runs in your browser and nothing is sent.',
    main, head: CSS, ogImage: '/src/assets/og/stories/password.jpg?v=1',
    ld: [
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Password test', url: `${SITE}/password/`, applicationCategory: 'SecurityApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
      crumbs([['Home', '/'], ['Password test', '/password/']]),
    ],
    scripts: `  <script src="/src/password-score.js?v=${VERSION}" defer></script>\n`,
  });
}

function feed(data) {
  const at = (iso) => new Date(`${iso}T08:00:00Z`).toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Zero Day Stories</title>
  <link>${SITE}/stories/</link>
  <atom:link href="${SITE}/stories/feed.xml" rel="self" type="application/rss+xml" />
  <description>Small mistakes that broke the internet, told from the original reports.</description>
  <language>en</language>
${data.stories.map((s) => `  <item>
    <title>${esc(s.title)}</title>
    <link>${SITE}${urlOf(s)}</link>
    <guid>${SITE}${urlOf(s)}</guid>
    <pubDate>${at(s.published || data.launched)}</pubDate>
    <description>${esc(s.desc)}</description>
  </item>`).join('\n')}
</channel>
</rss>
`;
}

module.exports = { ROOT, CSS, FEED, load, read, urlOf, plain, year, day, card, img, storyPage, hubPage, dailyPage, passwordPage, feed, events, pick, exampleRows };
