/**
 * scripts/lib/home-page.js — the homepage, built by gen-exam-pages.js. The stories come first
 * (data/stories.json), the practice exams are one quiet section near the end. Text lives here;
 * index.html is never edited by hand.
 * The two marked blocks (cq-videos, cq-social) belong to gen-video-sections.js: they are read
 * from the current index.html and put back unchanged.
 */
const { VERSION, page, footer, esc } = require('./chrome.js');
const S = require('./story-pages.js');

// The stories on the homepage, in this order. The first one is shown large; six fill the grid.
const SHOW = ['crowdstrike-outage', 'bangladesh-bank-heist', 'ariane-5', 'iloveyou', 'left-pad-broke-the-internet', 'wannacry'];
const LINE = ['iloveyou', 'heartbleed', 'left-pad-broke-the-internet', 'mirai', 'facebook-bgp-outage-2021'];
// Links under the search field.
const PICKS = [['ccna', 'CCNA'], ['security-plus', 'Security+'], ['aws-saa', 'AWS Solutions Architect'], ['az-104', 'AZ-104'], ['cka', 'CKA']];

const marked = (html, name) => {
  const a = `<!-- ${name}:start -->`, b = `<!-- ${name}:end -->`;
  const i = html.indexOf(a), j = html.indexOf(b, i);
  return i < 0 || j < 0 ? `${a}\n    ${b}` : html.slice(i, j + b.length);
};

/** Exams people can still book, and their practice questions, from data/index.json. */
function counts(index) {
  const packs = index.brands.flatMap((b) => b.packs || []).filter((p) => p.available !== false && ['live', 'changing'].includes(p.status));
  return { exams: packs.length, questions: packs.reduce((n, p) => n + p.question_count, 0) };
}

/** `g` holds the helpers of gen-exam-pages.js, `current` the index.html that is on disk. */
function homePage(m, g, index, current) {
  const { codes, num, title } = g;
  const n = counts(index);
  const data = S.load();
  const by = new Map(data.stories.map((s) => [s.slug, s]));
  const story = (slug) => { if (!by.has(slug)) throw new Error(`home-page.js: no story ${slug}`); return by.get(slug); };
  const slugs = new Set(m.exams.map((e) => e.slug));
  const picks = PICKS.filter(([s]) => slugs.has(s)).map(([s, name]) => `<a href="/exams/${s}/">${name}</a>`).join('\n        ');
  const exams = m.vendors.flatMap((v) => v.packs.filter((p) => p.exam && p.exam.indexable));

  const main = `    <section class="hero hero-dom" id="dom">
      <div class="dom-art" aria-hidden="true">
        <picture><source media="(max-width: 860px)" srcset="/src/assets/hero/dominoes-tall.webp" width="900" height="700"><img src="/src/assets/hero/dominoes-wide.webp" width="1600" height="840" alt="" fetchpriority="high"></picture>
        <video muted playsinline preload="none" width="1600" height="840" data-wide="/src/assets/hero/dominoes-wide.mp4" data-tall="/src/assets/hero/dominoes-tall.mp4"></video>
      </div>
      <div class="wrap">
        <h1>Small mistakes that broke the internet.</h1>
        <p class="lede">The true stories behind famous hacks, outages and bugs. Every one comes with the mistake, so you can make it yourself.</p>
        <p class="actions"><button class="btn" type="button" id="dom-push">Push the small one</button><a class="btn btn-2" href="/stories/">All ${data.stories.length} stories</a></p>
        <p class="dom-say" id="dom-say" role="status"></p>
      </div>
    </section>

    <section class="home-sec" aria-labelledby="h-stories"><div class="wrap">
      <div class="sec-head">
        <h2 id="h-stories">It started with something tiny</h2>
        <p class="more"><a href="/stories/">All stories</a></p>
      </div>
      <ul class="scs scs-home">
        ${SHOW.map((s, i) => S.card(story(s), { big: i === 0, cls: i === 0 ? 'sc-big' : '' })).join('\n        ')}
      </ul>
    </div></section>

    <section class="home-sec" aria-labelledby="h-play"><div class="wrap">
      <h2 class="sr-only" id="h-play">Two minutes to spare?</h2>
      <div class="play">
        <div class="play-x">
          <div>
            <h3>One of these two logins hides a real backdoor</h3>
            <p>Press both. Can you feel which one?</p>
          </div>
          <div class="demo-stage" data-demo="xz" data-more="/stories/xz-backdoor/"><p>${esc(story('xz-backdoor').demo.off)} <a href="/stories/xz-backdoor/">Read how that half second was noticed</a>.</p></div>
        </div>
        <a class="play-d" href="/daily/">
          <span class="play-line" aria-hidden="true">${LINE.map((s) => S.img(story(s))).join('')}</span>
          <h3>Daily five</h3>
          <p>Which came first, the love letter or the Mars probe? Put five events in order. Everybody gets the same five, and a new set tomorrow.</p>
          <span class="btn">Play today’s game</span>
        </a>
        <a class="play-p" href="/password/">
          <table aria-label="How long three passwords last">
            <tbody>
${S.exampleRows(['P@ssw0rd!', 'kV7#pq2Z', 'lamp river cactus monday violin']).map((r) => `              <tr><th scope="row">${esc(r.p)}</th><td>${r.bad}</td></tr>`).join('\n')}
            </tbody>
          </table>
          <h3>How long would your password last?</h3>
          <p>Against one graphics card. The test runs in your browser and sends nothing.</p>
          <span class="btn">Test a password</span>
        </a>
      </div>
    </div></section>

    ${marked(current, 'cq-videos')}

    <section class="home-sec" aria-labelledby="h-true"><div class="wrap home-how">
      <h2 id="h-true">True, and you can check it</h2>
      <ul>
        <li>We read the reports written by the companies, investigators and researchers who were there, not other articles about them.</li>
        <li>Every story links to those reports and gives the date we last checked them.</li>
        <li>When something is not proven, the story says so.</li>
      </ul>
    </div></section>

    <section class="band home-sec home-exams" aria-labelledby="h-exams"><div class="wrap">
      <div>
        <h2 id="h-exams">Studying for an IT exam?</h2>
        <p>CertQuests also has <strong id="n-questions">${num(n.questions)}</strong> free practice questions for <strong id="n-exams">${num(n.exams)}</strong> exams you can still book. Every answer is explained, and you do not need an account.</p>
        <form class="field home-search" id="home-search" role="search" action="/certifications/" method="get">
          <label for="home-q">Exam name or code</label>
          <div class="home-search-row">
            <input id="home-q" name="q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="For example SY0-701" />
            <button class="btn" type="submit">Find</button>
          </div>
          <div class="home-results on-paper" id="home-results" hidden></div>
          <p class="sr-only" id="home-say" role="status"></p>
        </form>
        <p class="home-picks">
        ${picks}
        </p>
        <p class="home-resume" id="home-resume" hidden></p>
      </div>
      <ul class="exam-names">
${exams.map((p) => `        <li data-pack="${esc(p.id)}"><a href="${p.exam.url}">${codes(title(p.rec))}</a> <span>${num(p.count)}</span></li>`).join('\n')}
      </ul>
    </div></section>
`;

  const extra = `    <div class="cq-footer-top">
      <section id="newsletter-section" aria-label="Newsletter" hidden>
        <form class="field" id="newsletter-cta-form" novalidate>
          <label for="newsletter-cta-email">Get the CertQuests newsletter</label>
          <div class="home-search-row">
            <input type="email" id="newsletter-cta-email" name="email" autocomplete="email" placeholder="Email address" required />
            <button type="submit" class="btn" id="newsletter-cta-btn">Subscribe</button>
          </div>
          <p id="newsletter-cta-status" role="status"></p>
          <p class="cq-footer-small">We use Brevo to send the newsletter. Your email is stored only for that purpose.</p>
        </form>
      </section>
      <nav class="cq-footer-social" aria-label="CertQuests on social media">
        ${marked(current, 'cq-social')}
      </nav>
    </div>
`;

  return page({
    urlPath: '/',
    title: 'CertQuests: famous hacks, outages and bugs you can try yourself',
    description: `How half a second exposed a backdoor and one typo stopped a bank robbery: ${data.stories.length} true stories of hacks, outages and bugs, each with a demo you can play. Free.`,
    main,
    foot: footer({ extra }),
    head: `${S.CSS}${S.FEED}  <meta name="referrer" content="strict-origin-when-cross-origin" />\n`,
    ogImage: '/src/assets/og/stories/home.jpg?v=2',
    ld: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'CertQuests', url: 'https://certquests.com/' },
      { '@context': 'https://schema.org', '@type': 'Organization', name: 'CertQuests', url: 'https://certquests.com/', logo: 'https://certquests.com/src/assets/icons/favicon-512.png' },
    ],
    scripts: `  <script src="/src/story-demos.js?v=${VERSION}" defer></script>\n  <script src="/src/home.js?v=${VERSION}" defer></script>\n`,
  });
}

module.exports = { homePage, counts };
