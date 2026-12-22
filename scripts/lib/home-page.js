/**
 * scripts/lib/home-page.js — the homepage, built by gen-exam-pages.js from the same data as the
 * exam pages. Text lives here; index.html is never edited by hand.
 * The two marked blocks (cq-videos, cq-social) belong to gen-video-sections.js: they are read
 * from the current index.html and put back unchanged.
 */
const { VERSION, page, footer, esc } = require('./chrome.js');

// Rows of the version rail: [slug, short name]. A slug that is not in the data is skipped.
const RAIL = [
  ['aws-soa-c02', 'AWS SysOps SOA-C02'], ['az-500', 'Azure Security AZ-500'], ['ccna', 'CCNA 200-301'],
  ['fortinet-nse4', 'Fortinet NSE 4'], ['security-plus', 'Security+ SY0-701'], ['aws-saa', 'AWS Architect SAA-C03'],
  ['az-104', 'Azure Admin AZ-104'], ['terraform-associate', 'Terraform Associate 004'],
];
// Links under the search field.
const PICKS = [['ccna', 'CCNA'], ['security-plus', 'Security+'], ['aws-saa', 'AWS Solutions Architect'], ['az-104', 'AZ-104'], ['cka', 'CKA']];
const SAMPLE = 'ccna';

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
  const { renderRail, questionBlock, codes, num, title, practiceUrl } = g;
  const n = counts(index);
  const recs = RAIL.map(([slug]) => m.bySlug.get(slug)).filter(Boolean);
  const bySlug = new Map(m.exams.map((e) => [e.slug, e]));
  const good = m.exams.filter((e) => e.indexable);
  const sample = bySlug.get(SAMPLE);
  const q = sample && g.printable(sample.rec, sample.pack.bank)[0];
  const vendors = m.vendors.map((v) => [v, v.packs.filter((p) => p.exam && p.exam.indexable)]).filter((x) => x[1].length);
  const picks = PICKS.filter(([s]) => bySlug.has(s)).map(([s, name]) => `<a href="/exams/${s}/">${name}</a>`).join('\n        ');

  const main = `    <section class="hero"><div class="wrap">
      <h1>Practice for the exam you can book today.</h1>
      <p class="lede">Free questions with every answer explained. No signup.</p>
      <form class="field home-search" id="home-search" role="search" action="/certifications/" method="get">
        <label for="home-q">Exam name or code</label>
        <div class="home-search-row">
          <input id="home-q" name="q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="For example SY0-701" />
          <button class="btn" type="submit">Find</button>
        </div>
        <div class="home-results" id="home-results" hidden></div>
        <p class="sr-only" id="home-say" role="status"></p>
      </form>
      <p class="home-picks">
        ${picks}
      </p>
      <p class="home-resume" id="home-resume" hidden></p>
    </div></section>

    <section class="home-rail" aria-labelledby="h-rail"><div class="wrap">
      <h2 id="h-rail">Which version is live?</h2>
${renderRail(recs, m, { names: new Map(RAIL), linkRetired: true })}
      <p><a href="/exam-changes/">See all exam changes</a></p>
    </div></section>
${q ? `
    <section class="band" aria-labelledby="h-try"><div class="wrap split">
      <div>
        <h2 id="h-try">Try one now</h2>
        <p>One question from our CCNA set. Pick an answer.</p>
      </div>
      <div class="split-main">
${questionBlock(q, 1, { heading: 'CCNA practice question' })}
        <p class="actions"><a class="btn" href="${practiceUrl(sample.pack.id, 'quick')}">Start a quick CCNA quiz</a></p>
      </div>
    </div></section>
` : ''}
    <section aria-labelledby="h-exams"><div class="wrap split">
      <div>
        <h2 id="h-exams">Exams by vendor</h2>
        <p>We have <strong id="n-questions">${num(n.questions)}</strong> practice questions for <strong id="n-exams">${num(n.exams)}</strong> exams you can still book. These have a page of checked questions. The number is the size of the full set.</p>
        <p><a href="/certifications/">All exams</a></p>
      </div>
      <div class="split-main home-vendors">
${vendors.map(([v, ps]) => `        <div class="vendor">
          <h3><a href="/certifications/${v.id}.html">${esc(v.name)}</a></h3>
          <ul>
${ps.map((p) => `            <li data-pack="${esc(p.id)}"><a href="${p.exam.url}">${codes(title(p.rec))}</a> <span>${num(p.count)}</span></li>`).join('\n')}
          </ul>
        </div>`).join('\n')}
      </div>
    </div></section>

    <section class="band" aria-labelledby="h-how"><div class="wrap split">
      <h2 id="h-how">How the questions are made</h2>
      <div class="split-main">
        <p>Our question banks are made by a certified IT professional.</p>
        <p>On exam pages, each question links to the official documentation it was checked against, with the date of the check.</p>
        <p>If you think an answer is wrong, use the report link under it.</p>
        <p><a href="/about/">More about CertQuests</a></p>
      </div>
    </div></section>

    ${marked(current, 'cq-videos')}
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
    title: 'Free IT certification practice questions | CertQuests',
    description: `Free practice questions for ${n.exams} IT exams you can still book, from CCNA and Security+ to AWS, Azure and Kubernetes. Every answer explained, no signup.`,
    main,
    foot: footer({ extra }),
    head: '  <meta name="referrer" content="strict-origin-when-cross-origin" />\n',
    ld: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'CertQuests', url: 'https://certquests.com/' },
      { '@context': 'https://schema.org', '@type': 'Organization', name: 'CertQuests', url: 'https://certquests.com/', logo: 'https://certquests.com/src/assets/icons/favicon-512.png' },
    ],
    scripts: `  <script src="/src/exam.js?v=${VERSION}" defer></script>\n  <script src="/src/home.js?v=${VERSION}" defer></script>\n`,
  });
}

module.exports = { homePage, counts };
