/**
 * scripts/lib/how-long.js — /how-long/: how fast famous failures happened and how long they lasted.
 * All times live in data/how-long.json. Used by gen-stories.js, how-long-pictures.js and the tests.
 */
const { VERSION, page, esc } = require('./chrome.js');
const P = require('./story-pages.js');

const SITE = 'https://zerodaystories.com';
const TITLE = 'Two seconds to break, 18 hours to repair';
const DAY = 86400;
const END = 45 * DAY;
/** The scale is logarithmic: every mark is many times longer than the one before. */
const TICKS = [[1, '1 second'], [60, '1 minute'], [3600, '1 hour'], [DAY, '1 day'], [30 * DAY, '1 month']];
const at = (seconds) => Math.round(1000 * Math.log(seconds) / Math.log(END)) / 10;
const load = () => P.read('data/how-long.json');

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const count = (list, test) => WORDS[list.filter(test).length];

/** The bars. `link` is off in the pictures. */
function chart(list, cls, by, link = true) {
  const rows = list.map((r) => {
    const s = by.get(r.slug);
    if (!s) throw new Error(`how-long.json: story ${r.slug} does not exist`);
    const name = link ? `<a href="${P.urlOf(s)}">${esc(r.name)}</a>` : `<strong>${esc(r.name)}</strong>`;
    return `          <li style="--at:${at(r.seconds)}%"><p>${name} <span>${esc(r.what)}</span></p><i aria-hidden="true"></i><b>${esc(r.time)}</b></li>`;
  });
  return `<div class="hl ${cls}">
        <ol>
${rows.join('\n')}
        </ol>
        <p class="hl-axis" aria-hidden="true">${TICKS.map(([t, n]) => `<span style="--at:${at(t)}%">${n}</span>`).join('')}</p>
      </div>`;
}

function howLongPage(data, d = load()) {
  const by = new Map(data.stories.map((s) => [s.slug, s]));
  const all = [...d.broke, ...d.over];
  const total = new Set(all.map((r) => r.slug)).size;
  const sources = [...new Map(all.map((r) => [r.source, r])).values()];
  const url = '/how-long/';
  const picture = '/src/assets/how-long/how-long-chart.png';
  const desc = `How long do hacks and outages last? ${total} famous failures on one chart, from the two seconds that wiped GitLab to the 38 days without internet in Tonga.`;
  const main = `    <section class="page-head">
      <div class="wrap">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/stories/">Stories</a></nav>
        <h1>${TITLE}</h1>
        <p class="lede">That was GitLab in 2017. We put ${total} famous hacks, outages and bugs on one clock, with the times from the original reports.</p>
      </div>
    </section>
    <div class="wrap hl-page">
      <h2>How fast it went wrong</h2>
      <p>In ${count(d.broke, (r) => r.seconds < 80 * 60)} of these ${WORDS[d.broke.length]}, the damage was done in less than 80 minutes.</p>
      ${chart(d.broke, 'hl-broke', by)}
      <h2>How long until it was over</h2>
      <p>${count(d.over, (r) => r.seconds < DAY).replace(/^./, (c) => c.toUpperCase())} of these ${WORDS[d.over.length]} ended within a day. The other ${count(d.over, (r) => r.seconds >= DAY)} took ten days or more.</p>
      ${chart(d.over, 'hl-over', by)}
      <p class="muted">Each mark on the scale is many times longer than the one before it. On an ordinary scale, with Tonga as wide as this page, everything shorter than an hour would be almost too thin to see.</p>
      <div class="hl-text">
        <h2>Why the repair takes longer</h2>
        <ul>
          <li><strong>The way back was never tried.</strong> Amazon had not fully restarted these parts of <a href="/news/aws-s3-outage-2017/">S3</a> for many years. The restart took longer than expected.</li>
          <li><strong>There was no step for “undo”.</strong> <a href="/stories/hawaii-missile-alert/">Hawaii</a> knew within about three minutes that the missile alert was false. The checklist did not say how to take it back.</li>
          <li><strong>The tools broke too.</strong> <a href="/news/facebook-bgp-outage-2021/">Facebook's</a> engineers needed the network to repair the network.</li>
          <li><strong>There was only one.</strong> <a href="/stories/tonga-undersea-cable/">Tonga</a> had a single cable to the rest of the world.</li>
        </ul>
        <h2>Use this chart</h2>
        <p>You may use the chart in an article, a lesson or a video. Please name Zero Day Stories and link to this page.</p>
        <p class="actions"><a class="btn" href="${picture}" download>Download the chart</a></p>
        <h2>How we counted</h2>
        <p>These are ${total} well-known cases with a time we could read in a report or in the news of the day. They were not picked at random, so they say nothing about the average outage.</p>
        <p>The end is not the same for everybody. For CrowdStrike we count how long the faulty file was online. Repairing the computers took much longer. For Facebook we count how long the name facebook.com could not be found, as Cloudflare measured it. The apps needed more time after that.</p>
        <h2>Sources</h2>
        <ul class="src-list">
${sources.map((r) => `          <li><a href="${esc(r.source)}" rel="noopener">${esc(r.name)}</a></li>`).join('\n')}
        </ul>
        <p class="muted">Checked against these sources on <time datetime="${d.checked}">${P.day(d.checked)}</time>.</p>
      </div>
    </div>`;
  return page({
    urlPath: url, title: 'How long do hacks and outages last? | Zero Day Stories', description: desc, main,
    head: `${P.CSS}  <link rel="stylesheet" href="/src/styles/how-long.css?v=${VERSION}" />\n`,
    ogImage: '/src/assets/og/stories/how-long.jpg?v=1', ogType: 'article',
    ld: [
      {
        '@context': 'https://schema.org', '@type': 'Article', headline: TITLE, description: desc,
        image: [`${SITE}/src/assets/og/stories/how-long.jpg`, SITE + picture],
        datePublished: d.published, dateModified: d.checked,
        author: { '@type': 'Organization', name: 'Zero Day Stories', url: `${SITE}/about/` },
        publisher: { '@type': 'Organization', name: 'Zero Day Stories', logo: { '@type': 'ImageObject', url: `${SITE}/src/assets/icons/favicon-512.png` } },
        mainEntityOfPage: SITE + url,
      },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ['Stories', '/stories/'], ['How long failures last', url]].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) },
    ],
  });
}

module.exports = { TITLE, TICKS, at, load, chart, howLongPage };
